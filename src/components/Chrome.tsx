'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { useStudio } from '@/lib/StudioProvider';
import { useWorkflow } from '@/lib/WorkflowProvider';
import { categories, getMaterial } from '@/lib/data';
import type { CategoryScope, Zone } from '@/lib/domain';
import { Button, Icon } from './ui';
import styles from './Chrome.module.css';


const navigation = [
  { href: '/', label: 'Overview', icon: 'box' },
  { href: '/opportunities', label: 'Opportunities', icon: 'truck' },
  { href: '/materials', label: 'Materials', icon: 'location' },
] as const;

export function Chrome({ children }: { children: ReactNode }) {
  const s = useStudio();
  const workflow = useWorkflow();
  const pathname = usePathname();
  const params = useSearchParams();
  const zoneName = s.zone === 'SA' ? 'South Africa' : 'Europe';
  const goldenId = s.zone === 'SA' ? 'sa-motor-15kw' : 'motor-15kw';
  const requestedReview = getMaterial(params.get('id') ?? '', s.zone);
  const reviewIds = s.reviewIds.filter((id) => Boolean(getMaterial(id, s.zone)));
  const activeReviewId = reviewIds.find((id) => id === requestedReview?.id)
    ?? reviewIds[0] ?? requestedReview?.id ?? goldenId;
  const presentationHref = s.href('/', {
    zone: 'EU', view: 'network', category: 'spares', scenario: 'risk', present: '1',
    plant: null, q: null, action: 'all',
    applied: null, review: null, id: null, outcome: null, stage: null,
  });
  const resultShown = pathname === '/review' && workflow.getProgress(activeReviewId).status === 'complete';
  const currentStep = pathname === '/' ? 0 : pathname === '/opportunities' ? 1
    : pathname.startsWith('/materials') ? 2 : resultShown ? 4 : 3;
  const steps = [
    { label: 'Overview', href: s.href('/') },
    { label: 'Opportunities', href: s.href('/opportunities') },
    { label: 'Material', href: s.href(`/materials/${goldenId}`) },
    { label: 'Review', href: s.href('/review', { review: goldenId, id: goldenId, outcome: null }) },
    { label: 'Result', href: s.href('/review', { review: goldenId, id: goldenId, outcome: '1' }) },
  ];

  return (
    <div className={styles.shell} data-design="network" data-presenting={s.presenting ? 'true' : 'false'}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <aside className={styles.sidebar}>
        <div className={styles.product}>
          <img src="/icons/inventory.png" alt="" width={34} height={34} />
          <strong>MIDAS <span>+</span> Brewventory</strong>
        </div>
        <nav aria-label="Main navigation" className={styles.navigation}>
          {navigation.map((item) => (
            <Link key={item.href} href={s.href(item.href)}
              aria-current={(item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)) ? 'page' : undefined}>
              <Icon name={item.icon} /><span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <Link href={s.href('/review')} className={styles.review} aria-current={pathname === '/review' ? 'page' : undefined}>
          <span>Review pack</span>
          <span className={styles.count} aria-label={`${s.reviewIds.length} materials in review`}>{s.reviewIds.length}</span>
        </Link>
        <section className={styles.chatPlaceholder} aria-label="Investigation chat preview">
          <div className={styles.chatTitle}><strong>Investigate</strong><span>Demo preview</span></div>
          <p>A fictional review prompt about the current stock.</p>
          <div className={styles.chatPrompt}>Why is this stock above range?</div>
          <div className={styles.chatInput} aria-disabled="true">Ask a follow-up… <span aria-hidden="true">↑</span></div>
          <small>Preview only · explanations in the demo are scripted</small>
        </section>
      </aside>

      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <div className={styles.contextTitle}>
            <strong>Inventory studio</strong><span>{zoneName} · Fictional scenario</span>
          </div>
          <div className={styles.headerControls}>
            <label className={styles.headerField}>
              <span>Zone</span>
              <select value={s.zone} onChange={(event) => s.setZone(event.target.value as Zone)}>
                <option value="EU">Europe</option><option value="SA">South Africa</option>
              </select>
            </label>
            {s.presenting ? (
              <Button intent="secondary" onClick={() => s.setPresenting(false)}>Exit presentation</Button>
            ) : (
              <Link href={presentationHref} onNavigate={() => workflow.restartDemo()} className={styles.presentButton}>Start 3-minute demo</Link>
            )}
            <details className={styles.about}>
              <summary>About</summary>
              <div>
                <strong>About this studio</strong>
                <p>The plants, materials and prices are fictional. Scripted explanations use the selected case and its review prompts.</p>
                <p>Each review and action runs as a local simulation. The outcome records the decisions you tried in this browser tab.</p>
                <p>Financial figures show what the scenario could save. They are illustrative estimates.</p>
              </div>
            </details>
          </div>
        </header>
        {s.presenting ? (
          <nav className={styles.presentation} aria-label="Presentation progress">
            <div className={styles.presentationTitle}><strong>From stock to action</strong><span>3-minute story</span></div>
            <ol>{steps.map((step, index) => (
              <li key={step.label}>
                <Link href={step.href} aria-current={index === currentStep ? 'step' : undefined}>
                  <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span><span>{step.label}</span>
                </Link>
              </li>
            ))}</ol>
          </nav>
        ) : null}
        <main id="main-content" className={styles.main} tabIndex={-1}>
          {pathname !== '/' ? <div className={styles.scope}>
            <label htmlFor="category-scope">Inventory family</label>
            <select id="category-scope" value={s.category} onChange={(event) => s.setCategory(event.target.value as CategoryScope)}>
              <option value="all">All categories</option>
              {categories.map((category) => <option key={category.key} value={category.key}>{category.name}</option>)}
            </select>
            <span className={styles.scopeContext}>{zoneName} · USD</span>
          </div> : null}
          {s.invalidSettings ? (
            <p role="status" className={styles.notice}>Some link settings were unavailable. Showing the default view; your next selection updates the link.</p>
          ) : null}
          {children}
          <footer className={styles.footer}>
            <span>Stock → insight → human decision → result</span><span>MIDAS + Brewventory</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
