'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { categoryName, filterMaterials, getMaterial, getMaterials } from '@/lib/data';
import type { CategoryScope, Material, Zone } from '@/lib/domain';
import { answerInvestigation } from '@/lib/investigation';
import { useStudio } from '@/lib/StudioProvider';
import { useWorkflow } from '@/lib/WorkflowProvider';
import styles from './InvestigationChat.module.css';

type Answer = ReturnType<typeof answerInvestigation>;
type Message = { id: number; role: 'user'; text: string } | { id: number; role: 'assistant'; answer: Answer };
type ConversationProps = { zone: Zone; category: CategoryScope; materials: readonly Material[]; materialId?: string; scopeLabel: string };
const starters = ['Why stock high?', 'What can we do?', 'Explain forecast'] as const;

function Conversation({ zone, category, materials, materialId, scopeLabel }: ConversationProps) {
  const studio = useStudio();
  const panelId = useId();
  const inputId = useId();
  const log = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [previousTopic, setPreviousTopic] = useState<string>();
  const [error, setError] = useState('');

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);

  function ask(raw: string) {
    const text = raw.trim().slice(0, 400);
    if (!text) return;
    try {
      const answer = answerInvestigation(text, {
        zone, category, materials,
        ...(materialId ? { materialId } : {}),
        ...(previousTopic ? { previousTopic } : {}),
      });
      const user: Message = { id: nextId.current++, role: 'user', text };
      const assistant: Message = { id: nextId.current++, role: 'assistant', answer };
      setMessages((current) => [...current, user, assistant].slice(-12));
      setPreviousTopic(answer.topic);
      setQuestion('');
      setError('');
    } catch {
      setError('Local demo answers are unavailable. Try another question.');
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(question);
  }

  return <section className={styles.root} data-open={open ? 'true' : 'false'} aria-label="Local investigation assistant">
    <button className={styles.mobileToggle} type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>Investigate this view</button>
    <div id={panelId} className={styles.panel}>
      <header className={styles.heading}><h2>Investigate</h2><p>Demo assistant · local answers</p></header>
      <p className={styles.scope}>{scopeLabel}</p>
      <div ref={log} className={styles.log} role="log" aria-label="Demo conversation" aria-live="polite" aria-relevant="additions" tabIndex={0}>
        {messages.length ? messages.map((message) => message.role === 'user'
          ? <div className={styles.question} key={message.id}><strong>You</strong><p>{message.text}</p></div>
          : <article className={styles.answer} key={message.id}>
            <h3>{message.answer.title}</h3><p>{message.answer.body}</p>
            {message.answer.bullets.length ? <ul>{message.answer.bullets.map((bullet, index) => <li key={index}>{bullet}</li>)}</ul> : null}
            {message.answer.materialIds.map((id) => {
              const material = getMaterial(id, zone);
              return material ? <Link key={id} className={styles.materialLink} href={studio.href(`/materials/${encodeURIComponent(material.id)}`)}>{material.name}</Link> : null;
            })}
            {message.answer.sources.length ? <details className={styles.sources}><summary>Sources</summary><ul>{message.answer.sources.map((source, index) => <li key={index}>{source}</li>)}</ul></details> : null}
          </article>) : <p className={styles.welcome}>Ask about stock, an action, or the forecast in this view.</p>}
      </div>
      {messages.length === 0 ? <div className={styles.starters}>{starters.map((starter) => <button key={starter} type="button" onClick={() => ask(starter)}>{starter}</button>)}</div> : null}
      <form className={styles.form} onSubmit={submit}>
        <label htmlFor={inputId}>Ask about this view</label>
        <textarea id={inputId} value={question} maxLength={400} rows={2} onChange={(event) => setQuestion(event.target.value)} placeholder={previousTopic ? 'Why? How much? Show calculation…' : 'Type a question…'} />
        <div className={styles.actions}><button className={styles.send} type="submit" disabled={!question.trim()}>Send</button>{messages.length ? <button className={styles.clear} type="button" onClick={() => { setMessages([]); setPreviousTopic(undefined); setQuestion(''); setError(''); }}>Clear</button> : null}</div>
        {error ? <p role="alert" className={styles.error}>{error}</p> : null}
      </form>
    </div>
  </section>;
}

export function InvestigationChat() {
  const studio = useStudio();
  const workflow = useWorkflow();
  const pathname = usePathname();
  const params = useSearchParams();
  let routeId: string | undefined;
  if (pathname.startsWith('/materials/')) {
    try { routeId = decodeURIComponent(pathname.slice('/materials/'.length).split('/')[0] ?? ''); } catch { routeId = undefined; }
  }
  const linked = pathname === '/review' ? getMaterial(params.get('id') ?? '', studio.zone) : undefined;
  const reviewRows = pathname === '/review' ? studio.reviewIds.map((id) => getMaterial(id, studio.zone)).filter((row): row is Material => Boolean(row)) : [];
  const focused = routeId ? getMaterial(routeId, studio.zone) : pathname === '/review' ? reviewRows.find((row) => row.id === linked?.id) ?? reviewRows[0] ?? linked : undefined;
  const listPage = pathname === '/materials' || pathname === '/opportunities';
  const rows = focused ? [focused] : listPage
    ? filterMaterials({ zone: studio.zone, category: studio.category, action: studio.action, stage: studio.stage, plant: studio.plant, query: studio.search })
    : getMaterials(studio.zone).filter((row) => studio.category === 'all' || row.category === studio.category);
  const materials = rows.map(workflow.effectiveMaterial);
  const category = focused?.category ?? studio.category;
  const scopeLabel = `${studio.zone === 'SA' ? 'South Africa' : 'Europe'} · ${focused?.name ?? categoryName(category)}`;
  const contextKey = JSON.stringify([studio.zone, studio.category, focused?.id, listPage ? [studio.action, studio.stage, studio.plant, studio.search] : null, materials.map((row) => [row.id, row.proposedQuantity, row.costsCents])]);
  return <Conversation key={contextKey} zone={studio.zone} category={category} materials={materials} scopeLabel={scopeLabel} {...(focused ? { materialId: focused.id } : {})} />;
}
