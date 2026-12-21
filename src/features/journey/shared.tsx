'use client';

import Link from 'next/link';
import type { FormEvent, ReactNode } from 'react';
import { Button, EmptyState, Icon, LinkButton, Money, Pill } from '@/components/ui';
import { categoryName, filterMaterials, getBenefit, getPlants } from '@/lib/data';
import type { ActionKey, Material } from '@/lib/domain';
import { formatQuantity } from '@/lib/format';
import { useStudio } from '@/lib/StudioProvider';
import { useWorkflow } from '@/lib/WorkflowProvider';
import { summarizeOpportunities } from '@/lib/opportunity-metrics';
import styles from './journey.module.css';

export const actionNames: Record<ActionKey, string> = {
  'buy-less': 'Stop or Block', move: 'Move Stock', recover: 'Salvage/Scrap',
};

export function JourneyHeader({ title, detail, children }: { title: string; detail: string; children?: ReactNode }) {
  return <header className={styles.pageHeader}>
    <div><h1>{title}</h1><p>{detail}</p></div>
    {children ? <div className={styles.headerActions}>{children}</div> : null}
  </header>;
}

export function Readiness({ material }: { material: Material }) {
  return <Pill tone={material.readiness === 'ready' ? 'gold' : material.readiness === 'blocked' ? 'dark' : 'neutral'}>
    {material.readiness === 'ready' ? 'Ready for review' : material.readiness === 'blocked' ? 'Blocked' : 'Checks needed'}
  </Pill>;
}

export function ActionSelector() {
  const studio = useStudio();
  const actions = studio.category === 'finished' ? ['all', 'move', 'recover'] as const : ['all', 'buy-less', 'move', 'recover'] as const;
  return <fieldset className={styles.actionPicker} disabled={studio.pending}>
    <legend>Action</legend>
    <div className={styles.actionOptions}>
      {actions.map(action => <label key={action} className={styles.actionOption}>
        <input type="radio" name="material-action" value={action} checked={studio.action === action} onChange={() => studio.setAction(action)} />
        <span>{action === 'all' ? 'All actions' : actionNames[action]}</span>
      </label>)}
    </div>
  </fieldset>;
}

export function MaterialFilters() {
  const studio = useStudio();
  const plants = getPlants(studio.zone);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('material-query') ?? '').trim();
    studio.setSearch(query);
  }
  return <div className={styles.filters}>
    <form className={styles.searchForm} onSubmit={submit} role="search" aria-label="Find a material">
      <label htmlFor="material-query">Search materials</label>
      <div className={styles.searchControls}>
        <input key={studio.search} id="material-query" name="material-query" type="search" defaultValue={studio.search} maxLength={120} placeholder="Material, code or plant" />
        <Button type="submit" intent="secondary" disabled={studio.pending}>Search</Button>
      </div>
    </form>
    <div className={styles.plantFilter}>
      <label htmlFor="receiving-plant">Receiving / owning plant</label>
      <select id="receiving-plant" value={studio.plant} onChange={event => studio.setPlant(event.target.value)} disabled={studio.pending}>
        <option value="all">All plants</option>
        {plants.map(plant => <option key={plant} value={plant}>{plant}</option>)}
        {studio.plant !== 'all' && !plants.includes(studio.plant) ? <option value={studio.plant}>Unknown plant: {studio.plant}</option> : null}
      </select>
    </div>
  </div>;
}

export function NoMaterials() {
  const studio = useStudio();
  return <EmptyState title="No materials match this view" detail="Try another material name or clear the filters.">
    <Link className="button button-secondary" href={studio.href('/materials', { category: 'all', action: 'all', stage: 'all', plant: null, q: null })}>Reset material filters</Link>
  </EmptyState>;
}

export function MaterialTable({ rows, caption }: { rows: readonly Material[]; caption: string }) {
  const studio = useStudio();
  const workflow = useWorkflow();
  if (rows.length === 0) return <NoMaterials />;
  return <div className={styles.tableScroll} role="region" aria-label={caption} tabIndex={0}>
    <table className={styles.materialTable}>
      <caption>{caption}</caption>
      <thead><tr><th scope="col">Material / plant</th><th scope="col">Proposed action</th><th scope="col">Estimated effect</th><th scope="col">Readiness</th></tr></thead>
      <tbody>{rows.map(source => {
        const material = workflow.effectiveMaterial(source);
        const benefit = getBenefit(material);
        return <tr key={material.id}>
          <th scope="row">
            <Link className={styles.materialLink} href={studio.href(`/materials/${material.id}`)}>{material.name}<Icon name="arrow-right" /></Link>
            <span className={styles.tableMeta}>{material.code} · {material.plant}</span>
            <span className={styles.tableMeta}>{categoryName(material.category)}</span>
          </th>
          <td><strong>{actionNames[material.action]} · {formatQuantity(material.proposedQuantity, material.unit)}</strong><span className={styles.tableMeta}>{material.stage}</span></td>
          <td><strong className={styles.tableValue}><Money cents={benefit.measure === 'Stock to redeploy' || material.readiness === 'blocked' ? benefit.grossCents : benefit.netCents} /></strong><span className={styles.tableMeta}>{material.readiness === 'blocked' ? 'Blocked · excluded' : benefit.measure === 'Purchase avoidance' ? 'Estimated savings · net' : benefit.measure === 'Recovery estimate' ? 'Recovery estimate · net' : 'Stock value to move'}</span>{benefit.measure !== 'Stock to redeploy' && material.readiness !== 'blocked' ? <span className={styles.tableMeta}>Gross <Money cents={benefit.grossCents} />{benefit.netCents === null ? ' · costs missing' : ''}</span> : null}</td>
          <td><Readiness material={material} />{studio.reviewIds.includes(material.id) ? <span className={styles.tableMeta}>In review draft</span> : null}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

export function ScopeLine({ count }: { count: number }) {
  const studio = useStudio();
  return <p className={styles.scopeLine} role="status">
    {studio.pending ? 'Updating view…' : `${count} ${count === 1 ? 'material' : 'materials'}`}<span aria-hidden="true"> · </span>{categoryName(studio.category)}
    {studio.stage !== 'all' ? ` · ${studio.stage}` : ''}{studio.action !== 'all' ? ` · ${actionNames[studio.action]}` : ''}{studio.plant !== 'all' ? ` · ${studio.plant}` : ''}{studio.search ? ` · “${studio.search}”` : ''}
  </p>;
}

export function OpportunityValues({ rows, variant = 'cell' }: { rows: readonly Material[]; variant?: 'stage' | 'cell' }) {
  const summary = summarizeOpportunities(rows);
  const eligible = rows.filter(material => material.readiness !== 'blocked');
  const purchases = eligible.filter(material => getBenefit(material).measure === 'Purchase avoidance');
  const knownPurchase = purchases.some(material => getBenefit(material).netCents !== null);
  const recovery = eligible.filter(material => getBenefit(material).measure === 'Recovery estimate');
  const knownRecovery = recovery.some(material => getBenefit(material).netCents !== null);
  const stock = eligible.some(material => getBenefit(material).measure === 'Stock to redeploy');
  if (!eligible.length) return <span className={styles.noStageValue}>{rows.length ? 'No eligible value' : 'No materials in scope'}</span>;
  return <span className={`${styles.opportunityValues} ${variant === 'stage' ? styles.stageValues : ''}`}>
    {purchases.length ? <span><strong>{knownPurchase ? <Money cents={summary.savingsCents} compact /> : 'Not evaluated'}</strong><small>{knownPurchase ? 'Estimated savings' : 'Savings · costs missing'}</small></span> : null}
    {recovery.length ? <span><strong>{knownRecovery ? <Money cents={summary.recoveryCents} compact /> : 'Not evaluated'}</strong><small>{knownRecovery ? 'Net recovery estimate' : 'Recovery · costs missing'}</small></span> : null}
    {stock ? <span><strong><Money cents={summary.stockToMoveCents} compact /></strong><small>Stock to move</small></span> : null}
    {purchases.some(material => getBenefit(material).netCents === null) && knownPurchase ? <small>Plus purchases with costs missing</small> : null}
    {recovery.some(material => getBenefit(material).netCents === null) && knownRecovery ? <small>Plus recovery with costs missing</small> : null}
  </span>;
}

function ProcessStage({ stage, rows }: { stage: string; rows: readonly Material[] }) {
  const studio = useStudio();
  const matches = rows.filter(material => material.stage === stage);
  const category = studio.category === 'all' && ['Made', 'In stock', 'Sent', 'Delivered'].includes(stage) ? 'finished' : studio.category;
  return <button className={styles.processStage} type="button" aria-pressed={studio.stage === stage} disabled={!matches.length} onClick={() => studio.setOpportunityFilter(category, studio.action, studio.stage === stage ? 'all' : stage)}>
    <span className={styles.processStageName}>{stage}</span>
    <OpportunityValues rows={matches} variant="stage" />
    <span className={styles.processStageCount}>{matches.length} {matches.length === 1 ? 'material' : 'materials'}</span>
  </button>;
}

function StageGroup({ title, stages, rows }: { title: string; stages: readonly string[]; rows: readonly Material[] }) {
  return <div className={styles.processGroup}><h3>{title}</h3><div className={styles.processSteps}>{stages.map((stage, index) => <div className={styles.processStep} key={stage}><ProcessStage stage={stage} rows={rows} />{index < stages.length - 1 ? <span className={styles.processArrow} aria-hidden="true"><Icon name="arrow-right" /></span> : null}</div>)}</div></div>;
}

export function StageRail() {
  const studio = useStudio();
  const workflow = useWorkflow();
  const rows = filterMaterials({ zone: studio.zone, category: studio.category, action: studio.action, plant: studio.plant, query: studio.search }).map(workflow.effectiveMaterial);
  return <section className={styles.processPanel} aria-labelledby="stage-heading">
    <div className={styles.stageHeading}><div><h2 id="stage-heading">{studio.category === 'finished' ? 'From stock to demand' : 'Find the point to act'}</h2><p className="small muted">{studio.action === 'all' ? 'All actions' : actionNames[studio.action]} · each material appears in one stage.</p></div>{studio.stage !== 'all' ? <Button type="button" intent="quiet" onClick={() => studio.setOpportunityFilter(studio.category, studio.action, 'all')}>All stages</Button> : null}</div>
    <div className={styles.processScroller} role="region" aria-label="Process stages and opportunity values" tabIndex={0}>
      {studio.category === 'finished' ? <StageGroup title="Finished goods" stages={['Made', 'In stock', 'Sent', 'Delivered']} rows={rows} /> : <>
        <div className={styles.processMain}><StageGroup title="Before order" stages={['Request made', 'Request approved']} rows={rows} /><span className={styles.processGroupArrow} aria-hidden="true"><Icon name="arrow-right" /></span><StageGroup title="Committed" stages={['Order placed', 'Stock received', 'Invoice received', 'Paid']} rows={rows} /></div>
        <div className={styles.existingBranch}><div><h3>Existing stock</h3><p>Find a use before recovery.</p></div><ProcessStage stage="Stock already here" rows={rows} /></div>
        {studio.category === 'all' && rows.some(material => material.category === 'finished') ? <div className={styles.finishedBranch}><StageGroup title="Finished goods · stock to demand" stages={['Made', 'In stock', 'Sent', 'Delivered']} rows={rows.filter(material => material.category === 'finished')} /></div> : null}
      </>}
    </div>
  </section>;
}

export function MaterialLanes({ rows }: { rows: readonly Material[] }) {
  const studio = useStudio();
  return <div className={styles.networkLanes} aria-label="Source and receiving plant lanes">{rows.map(material => <div className={styles.networkLane} key={material.id}>
    <div><span>{material.sourcePlant ? 'Source stock' : 'Stock on site'}</span><strong>{material.sourcePlant ?? material.plant}</strong><span>{material.name}</span></div>
    <div><span>{material.action === 'recover' ? 'Next decision' : 'Receiving need'}</span><strong>{material.action === 'recover' ? 'Recovery review' : material.plant}</strong><span>{actionNames[material.action]} · {material.stage}</span></div>
    <Link href={studio.href(`/materials/${material.id}`)}>View material</Link>
  </div>)}</div>;
}

export function SelectedStory({ material, variant = 'story' }: { material: Material; variant?: 'story' | 'inspector' }) {
  const studio = useStudio();
  const workflow = useWorkflow();
  const benefit = getBenefit(workflow.effectiveMaterial(material));
  if (variant === 'inspector') return <aside className={styles.inspector}>
    <h2>{material.name}</h2><p>{material.issue}</p><strong className={styles.inspectorValue}><Money cents={benefit.grossCents} compact /></strong><p>{benefit.measure} · estimated gross</p>
    <LinkButton href={studio.href(`/materials/${material.id}`)}>View recommendation</LinkButton>
  </aside>;
  return <section className={styles.storyNext}>
    <div><h2>{material.name}</h2><p>{material.issue}</p><p><strong>{actionNames[material.action]}</strong> · <Money cents={benefit.grossCents} /> estimated {benefit.measure.toLowerCase()}</p></div>
    <LinkButton href={studio.href(`/materials/${material.id}`)}>Next: review this material <Icon name="arrow-right" /></LinkButton>
  </section>;
}
