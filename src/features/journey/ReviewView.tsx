'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, EmptyState, Evidence, LinkButton, Money } from '@/components/ui';
import { getBenefit, getMaterial } from '@/lib/data';
import type { Benefit, Material } from '@/lib/domain';
import { formatQuantity, number } from '@/lib/format';
import { useStudio } from '@/lib/StudioProvider';
import { useWorkflow } from '@/lib/WorkflowProvider';
import { actionNames, JourneyHeader, MaterialLanes, Readiness } from './shared';
import styles from './journey.module.css';

const measureOrder: readonly Benefit['measure'][] = ['Purchase avoidance', 'Recovery estimate', 'Stock to redeploy'];

function ReviewMeasures({ rows }: { rows: readonly Material[] }) {
  return <div className={styles.reviewMeasures}>{measureOrder.map(measure => {
    const matching = rows.filter(material => getBenefit(material).measure === measure);
    if (!matching.length) return null;
    const eligible = matching.filter(material => material.readiness !== 'blocked');
    const netKnown = eligible.every(material => getBenefit(material).netCents !== null);
    return <div key={measure} className={styles.reviewMeasure}><h3>{measure}</h3>
      {eligible.length ? <><strong><Money cents={eligible.reduce((sum, material) => sum + getBenefit(material).grossCents, 0)} /></strong><p>{measure === 'Stock to redeploy' ? 'Stock value' : 'Gross estimate'} · {eligible.length} {eligible.length === 1 ? 'material' : 'materials'}</p><p>{measure === 'Stock to redeploy' ? 'A move alone does not create a saving.' : netKnown ? <>Net estimate <Money cents={eligible.reduce((sum, material) => sum + getBenefit(material).netCents!, 0)} /></> : 'Net not evaluated: costs are missing.'}</p></> : <p>Blocked stock. No eligible value.</p>}
      {matching.length !== eligible.length ? <p>{matching.length - eligible.length} blocked {matching.length - eligible.length === 1 ? 'item' : 'items'} excluded.</p> : null}
    </div>;
  })}</div>;
}

function ReviewMaterial({ material, active }: { material: Material; active: boolean }) {
  const studio = useStudio();
  const router = useRouter();
  const benefit = getBenefit(material);
  function remove() {
    const remaining = studio.reviewIds.filter(id => id !== material.id);
    router.push(studio.href('/review', { review: remaining.length ? remaining.join(',') : null, id: remaining[0] ?? null }));
  }
  return <article className={styles.reviewMaterial}>
    <div className={styles.reviewMaterialHeading}><div><h3><Link href={studio.href('/review', { id: material.id })} aria-current={active ? 'true' : undefined}>{material.name}</Link></h3><p>{material.code} · {material.plant}</p></div><Button type="button" intent="quiet" aria-label={`Remove ${material.name} from review`} onClick={remove}>Remove</Button></div>
    <div className={styles.reviewMaterialInfo}><Readiness material={material} /><span>{actionNames[material.action]} · {formatQuantity(material.proposedQuantity, material.unit)}</span><span><Money cents={benefit.grossCents} /> · {benefit.measure.toLowerCase()}</span></div>
    <Evidence title={`Evidence and calculation · ${material.code}`}><ul>{material.evidence.map(item => <li key={item}>{item}</li>)}</ul><p>Current proposal: {formatQuantity(material.proposedQuantity, material.unit)} × {(material.unitPriceCents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })} = <Money cents={benefit.grossCents} />.</p><p>Costs: {benefit.costsCents === null ? 'quote missing' : <Money cents={benefit.costsCents} />}. Net: {benefit.netCents === null ? 'not evaluated' : <Money cents={benefit.netCents} />}.</p><Link className={styles.textLink} href={studio.href(`/materials/${material.id}`)}>Change quantity or costs</Link></Evidence>
  </article>;
}

function DecisionControls({ material }: { material: Material }) {
  const studio = useStudio();
  const workflow = useWorkflow();
  const progress = workflow.getProgress(material.id);
  const [declining, setDeclining] = useState(false);
  const currentRole = progress.roles[progress.approvals.length];
  const needsPreparation = ['draft', 'stale', 'declined', 'failed'].includes(progress.status);
  function decline(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
    if (!reason) return;
    workflow.decline(material, reason); setDeclining(false);
  }
  return <section className={styles.workflowAction} aria-label="Next review action">
    <h3>{progress.status === 'complete' ? 'Result checked' : progress.status === 'check' ? 'Confirm the result' : progress.status === 'ready' ? 'Ready to act' : progress.status === 'review' ? `${currentRole} decision` : 'Prepare the current proposal'}</h3>
    <p role="status">{progress.reason ?? (progress.status === 'complete' ? 'The action and readback match. Value remains estimated.' : progress.status === 'check' ? 'Compare the action draft with its local readback.' : progress.status === 'ready' ? 'All required reviewers accepted this version.' : progress.status === 'review' ? `${progress.approvals.length} of ${progress.roles.length} decisions recorded.` : 'Review the current quantity, costs and open checks.')}</p>
    <div className={styles.workflowButtons}>
      {needsPreparation ? <Button type="button" onClick={() => workflow.prepare(material)} disabled={material.readiness === 'blocked' || material.costsCents === null}>Prepare review</Button> : null}
      {progress.status === 'review' ? <Button type="button" onClick={() => workflow.approve(material)}>Approve</Button> : null}
      {progress.status === 'ready' ? <Button type="button" onClick={() => workflow.execute(material)}>Confirm action</Button> : null}
      {progress.status === 'check' ? <Button type="button" onClick={() => workflow.checkResult(material)}>Check result</Button> : null}
      {['review', 'ready'].includes(progress.status) ? <Button type="button" intent="secondary" onClick={() => setDeclining(value => !value)} aria-expanded={declining} aria-controls="decline-review">Return for changes</Button> : null}
      {progress.status === 'complete' && material.avoidsPurchase ? <LinkButton href={studio.href('/', { scenario: 'action', applied: material.id, category: material.category })}>View updated balance</LinkButton> : null}
      {needsPreparation || progress.status === 'complete' ? <LinkButton intent="secondary" href={studio.href(`/materials/${material.id}`)}>Change inputs</LinkButton> : null}
    </div>
    {declining ? <form id="decline-review" className={styles.declineForm} onSubmit={decline}><label htmlFor="return-reason">What needs to change?</label><input id="return-reason" name="reason" required maxLength={300} placeholder="Enter a short reason" /><Button type="submit" intent="secondary">Return review</Button></form> : <div id="decline-review" />}
    {material.costsCents === null ? <p>Add the missing cost quote in Material Details before preparing review.</p> : null}
  </section>;
}

export function ReviewView() {
  const studio = useStudio();
  const workflow = useWorkflow();
  const params = useSearchParams();
  const rows = studio.reviewIds.map(id => getMaterial(id, studio.zone)).filter((material): material is Material => Boolean(material)).map(workflow.effectiveMaterial);
  const linked = params.get('id') ? getMaterial(params.get('id')!, studio.zone) : undefined;
  const material = rows.find(row => row.id === linked?.id) ?? (rows.length ? rows[0] : linked ? workflow.effectiveMaterial(linked) : undefined);
  if (!material) return <div className={styles.journey}><JourneyHeader title="Review" detail="Bring the action, evidence and decisions together." /><EmptyState title="Choose a material to begin" detail="Open a material and prepare it for review."><LinkButton href={studio.href('/materials')}>Browse materials</LinkButton></EmptyState></div>;
  const progress = workflow.getProgress(material.id);
  const activeStep = ['draft', 'stale', 'declined', 'failed'].includes(progress.status) ? 0 : progress.status === 'review' ? 1 : progress.status === 'ready' ? 2 : 3;
  const reviewRows = rows.length ? rows : [material];
  const benefit = getBenefit(material);

  return <div className={`${styles.journey} ${styles[studio.layout]} ${studio.presenting ? styles.presenting : ''}`}>
    <JourneyHeader title={progress.status === 'complete' ? 'Outcome' : 'Review'} detail={`${material.name} · ${formatQuantity(material.proposedQuantity, material.unit)} · ${actionNames[material.action]}`}><LinkButton intent="secondary" href={studio.href(`/materials/${material.id}`)}>Back to material</LinkButton></JourneyHeader>
    <ol className={styles.workflowRail} aria-label="Review progress">{['Review', 'Decision', 'Action', 'Outcome'].map((step, index) => <li key={step} data-active={index === activeStep} aria-current={index === activeStep ? 'step' : undefined}>{step}{index < activeStep ? ' · done' : ''}</li>)}</ol>
    {studio.layout === 'network' ? <MaterialLanes rows={[material]} /> : null}
    {studio.layout === 'editorial' ? <DecisionControls key={material.id} material={material} /> : null}

    <div className={styles.reviewLayout}>
      <section className={`panel ${styles.reviewList}`} aria-labelledby="selected-actions-title"><div className={styles.reviewListHeading}><h2 id="selected-actions-title">{reviewRows.length > 1 ? 'Selected actions' : 'The proposal'}</h2><span className="small muted">Review version {progress.binding.revision}</span></div>
        {reviewRows.map(row => <ReviewMaterial material={row} active={row.id === material.id} key={row.id} />)}
        {studio.layout !== 'editorial' ? <DecisionControls key={material.id} material={material} /> : null}
        {progress.status === 'complete' && progress.result ? <section aria-labelledby="outcome-title"><h2 id="outcome-title" className={styles.outcomeTitle}>What changed</h2><div className={styles.outcome}><div><span>{benefit.measure} · gross</span><strong><Money cents={progress.result.grossCents} /></strong></div><div><span>{benefit.measure === 'Stock to redeploy' ? 'Net benefit' : 'Net estimate'}</span><strong>{progress.result.netCents === null ? 'Not evaluated' : <Money cents={progress.result.netCents} />}</strong></div><div><span>Quantity in the action</span><strong>{formatQuantity(material.proposedQuantity, material.unit)}</strong></div><div><span>Readback</span><strong>Matched</strong></div></div><p className={styles.bottomNote}>Finance validation and captured value remain unavailable.</p></section> : null}
      </section>

      <aside className={styles.reviewAside}>
        <section className={styles.ownerPanel} aria-labelledby="owners-title"><h2 id="owners-title">Required decisions</h2><p>Each decision belongs to this quantity and cost version.</p><ol className={styles.ownerList}>{progress.roles.map(role => <li key={role}><strong>{role}</strong><span>{progress.approvals.includes(role) ? 'Approved' : 'Awaiting decision'}</span></li>)}</ol></section>
        <section className={`panel ${styles.draftStatus}`} aria-labelledby="draft-status-title"><h2 id="draft-status-title">Current version</h2><dl className={styles.metaList}><div><dt>Review version</dt><dd>{progress.binding.revision}</dd></div><div><dt>Decisions</dt><dd>{progress.decisionState}</dd></div><div><dt>Action</dt><dd>{progress.executionState === 'simulated' ? 'SIMULATED' : 'Not requested'}</dd></div><div><dt>Value</dt><dd>Estimated</dd></div></dl><Evidence title="Versions and activity"><dl className={styles.metaList}><div><dt>Snapshot</dt><dd>{progress.binding.snapshotId}</dd></div><div><dt>Calculation</dt><dd>{progress.binding.calculationId}</dd></div></dl><ol className={styles.eventList}>{progress.events.map(event => <li key={event.id}>{event.label}<small>{new Date(event.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small></li>)}</ol>{progress.events.length === 0 ? <p>No decisions recorded yet.</p> : null}</Evidence></section>
      </aside>
    </div>

    <section className={`panel ${styles.reviewValuePanel}`} aria-labelledby="review-values-title"><div className={styles.sectionLine}><h2 id="review-values-title">Value by measure</h2><span className={styles.estimateLabel}>Estimated</span></div><ReviewMeasures rows={reviewRows} /><p className={styles.bottomNote}>Measures stay separate. A stock movement does not itself reduce group stock.</p></section>

    {progress.receipt ? <Evidence title="Action receipt and readback"><p><strong>{progress.receipt.label}</strong></p><p>Reference: {progress.receipt.reference}</p><div className={styles.tableScroll}><table><caption>Quantity reconciliation ({material.unit})</caption><thead><tr><th scope="col">Quantity</th><th scope="col">Before</th><th scope="col">After</th><th scope="col">Readback</th></tr></thead><tbody>{(['purchaseQuantity', 'transferQuantity', 'recoveryQuantity'] as const).map(key => <tr key={key}><th scope="row">{key === 'purchaseQuantity' ? 'Purchase' : key === 'transferQuantity' ? 'Transfer' : 'Recovery'}</th><td>{number(progress.receipt!.before[key])}</td><td>{number(progress.receipt!.after[key])}</td><td>{number(progress.receipt!.readback[key])}</td></tr>)}</tbody></table></div><p>Reconciliation: {progress.receipt.reconciliation}. Finance value state: estimated.</p></Evidence> : null}
    {workflow.persistenceMessage ? <p role="status" className={styles.selectionNotice}>{workflow.persistenceMessage}</p> : null}
    <div className={styles.headerActions}><Button type="button" intent="quiet" onClick={() => workflow.revise(material.id)}>Reopen review</Button><Button type="button" intent="quiet" onClick={() => workflow.reset(material.id)}>Reset this material</Button><Link className={styles.textLink} href={studio.href('/materials')}>Back to materials</Link></div>
  </div>;
}
