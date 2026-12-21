'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, EmptyState, Evidence, Icon, LinkButton, Money, Pill } from '@/components/ui';
import { categoryName, getBenefit, getMaterial } from '@/lib/data';
import type { Material } from '@/lib/domain';
import { formatQuantity, number, unitLabel } from '@/lib/format';
import { getMaterialInputBounds, validateMaterialInputs } from '@/lib/workflow';
import { useStudio } from '@/lib/StudioProvider';
import { useWorkflow } from '@/lib/WorkflowProvider';
import { AIInsightsPanel } from '@/features/insights/AIInsightsPanel';
import { actionNames, JourneyHeader, MaterialLanes, Readiness } from './shared';
import styles from './journey.module.css';

const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });

function MaterialInputsForm({ material, source }: { material: Material; source: Material }) {
  const workflow = useWorkflow();
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(false);
  const bounds = getMaterialInputBounds(source);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const quantity = Number(data.get('quantity'));
    const rawCosts = String(data.get('costs') ?? '').trim();
    const costsCents = rawCosts === '' ? null : Math.round(Number(rawCosts) * 100);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > source.proposedQuantity) { setError(`Use a whole quantity from 1 to ${number(source.proposedQuantity)}.`); return; }
    const checked = validateMaterialInputs(source, { quantity, costsCents });
    if (!checked.success) { setError(checked.error); return; }
    workflow.updateInputs(material.id, checked.inputs);
    setError(''); setUpdated(true);
  }
  return <form className={styles.inputForm} onSubmit={submit}>
    <label htmlFor="action-quantity">Quantity ({material.unit})<input id="action-quantity" name="quantity" type="number" min="1" max={source.proposedQuantity} step="1" required defaultValue={material.proposedQuantity} /></label>
    <label htmlFor="action-cost">Incremental costs (USD)<input id="action-cost" name="costs" type="number" min="0" max={bounds.maxCostsCents / 100} step="0.01" defaultValue={material.costsCents === null ? '' : material.costsCents / 100} placeholder="Quote missing" /></label>
    <p className={styles.inputHelp}>Up to {formatQuantity(source.proposedQuantity, source.unit)}. Leave costs blank when the quote is unknown.</p>
    {error ? <p className={styles.formError} role="alert">{error}</p> : null}
    <div className={styles.inputActions}><Button type="submit" intent="secondary">Update estimate</Button><p className={styles.inputHelp} role="status">{updated ? 'Estimate updated. Prior decisions need a fresh review.' : ''}</p></div>
  </form>;
}

function StockRoute({ material }: { material: Material }) {
  const recovering = material.action === 'recover';
  return <div className={styles.stockRoute} aria-label={recovering ? 'Current stock and receiving-use status' : 'Source and receiving plant'}>
    <div><span className={styles.fieldLabel}>{recovering ? 'Stock location' : material.sourcePlant ? 'Source plant' : 'Stock already on site'}</span><strong>{material.sourcePlant ?? material.plant}</strong><span>{formatQuantity(material.stockQuantity, material.unit)} on hand</span></div>
    <div className={styles.routeConnector}><Icon name={recovering ? 'recycle' : material.sourcePlant ? 'truck' : 'box'} /><span>{recovering ? 'Review route' : material.sourcePlant ? 'Proposed move' : 'Use on site'}</span></div>
    <div><span className={styles.fieldLabel}>{recovering ? 'Receiving use' : 'Receiving plant'}</span><strong>{recovering ? 'Not established' : material.plant}</strong><span>{recovering ? 'Disposition decision pending' : `${formatQuantity(material.requiredQuantity, material.unit)} required`}</span></div>
  </div>;
}

export function MaterialView({ id }: { id: string }) {
  const studio = useStudio();
  const workflow = useWorkflow();
  const router = useRouter();
  const source = getMaterial(id, studio.zone);
  if (!source) return <div className={styles.journey}><EmptyState title="This material is not in the selected zone" detail="Return to Materials or switch the zone to open this item."><LinkButton href={studio.href('/materials')}>Browse materials</LinkButton></EmptyState></div>;
  const material = workflow.effectiveMaterial(source);

  const benefit = getBenefit(material);
  const canApply = material.avoidsPurchase && material.readiness !== 'blocked';
  const selected = studio.reviewIds.includes(material.id);
  const progress = workflow.getProgress(material.id);
  const priceLabel = material.action === 'recover' ? 'Indicative recovery price' : material.avoidsPurchase ? 'Purchase price' : 'Stock valuation per unit';
  const recommendation = material.readiness === 'blocked' ? 'Keep protected stock in place.' : material.action === 'recover' ? `Review recovery for ${formatQuantity(material.proposedQuantity, material.unit)}.` : material.sourcePlant ? `Move ${formatQuantity(material.proposedQuantity, material.unit)} to ${material.plant}.` : `Use ${formatQuantity(material.proposedQuantity, material.unit)} already on site.`;
  function prepareReview() {
    workflow.prepare(material);
    router.push(studio.href('/review', { id: material.id, review: [...new Set([...studio.reviewIds, material.id])].join(',') }));
  }

  return <div className={`${styles.journey} ${styles[studio.layout]} ${studio.presenting ? styles.presenting : ''}`}>
    <nav aria-label="Material breadcrumb" className={styles.breadcrumb}><Link href={studio.href('/materials')}>Materials</Link><span aria-hidden="true">/</span><span>{material.code}</span></nav>
    <JourneyHeader title={material.name} detail={`${material.code} · ${categoryName(material.category)} · ${material.stage}`}>
      <Readiness material={material} />
    </JourneyHeader>
    {studio.layout === 'network' ? <MaterialLanes rows={[material]} /> : null}

    <div className={styles.detailLayout}>
      <div className={styles.detailMain}>
        <section className={`panel ${styles.decisionPanel}`} aria-labelledby="proposed-action-title">
          <div className={styles.decisionTop}><Pill tone="dark">{actionNames[material.action]}</Pill><span className="small muted">{material.stage}</span></div>
          <h2 id="proposed-action-title">{recommendation}</h2>
          <p className={styles.issue}>{material.issue}</p>
          <StockRoute material={material} />
          <div className={styles.quantities}>
            <div><span className={styles.fieldLabel}>{material.readiness === 'blocked' ? 'Candidate quantity · blocked' : 'Proposed quantity'}</span><strong>{number(material.proposedQuantity)} <span>{unitLabel(material.unit, material.proposedQuantity)}</span></strong></div>
            <div><span className={styles.fieldLabel}>{priceLabel}</span><strong>{price.format(material.unitPriceCents / 100)} <span>/ {material.unit}</span></strong></div>
          </div>
          <p className={styles.calculationLine}>Quantity × price = <Money cents={benefit.grossCents} /> {benefit.measure.toLowerCase()}{material.readiness === 'blocked' ? ' valuation; no eligible action.' : ' before costs.'}</p>
          {material.readiness !== 'blocked' ? <MaterialInputsForm key={material.id} material={material} source={source} /> : null}
        </section>

        <section className={`panel ${styles.evidencePanel}`} aria-labelledby="evidence-title">
          <div className={styles.sectionLine}><h2 id="evidence-title">Evidence behind the action</h2><span className={styles.sourceLabel}>Source snapshot</span></div>
          <ul className={styles.evidenceList}>{material.evidence.map((item, index) => <li key={item}><span className={styles.evidenceNumber} aria-hidden="true">{index + 1}</span><p>{item}</p></li>)}</ul>
          {material.proposedQuantity !== source.proposedQuantity || material.costsCents !== source.costsCents ? <p className={styles.baselineNote}>Source notes retain the original proposal. The current quantity and costs above drive this estimate.</p> : null}
          <Evidence title="Source and value boundaries">
            <dl className={styles.metaList}><div><dt>Source</dt><dd>Fictional studio sample · {material.code}</dd></div><div><dt>Data mode</dt><dd>Synthetic; no corporate source connected</dd></div><div><dt>Explanation</dt><dd>Prewritten fixture explanation; no live AI call</dd></div><div><dt>Source as-of date</dt><dd>Not specified in this synthetic fixture</dd></div><div><dt>Value stage</dt><dd>Estimated; not Finance-validated or captured</dd></div></dl>
            <p>Inputs use USD and a price unit of one {material.unit}. Book value is shown separately. A network transfer by itself does not reduce group stock or establish a saving.</p>
          </Evidence>
        </section>

        <section className={`panel ${styles.checksPanel}`} aria-labelledby="checks-title">
          <h2 id="checks-title">{material.readiness === 'blocked' ? 'Why the action is blocked' : material.blockers.length ? 'Checks before a decision' : 'Ready for the human check'}</h2>
          {material.blockers.length ? <ul className={styles.checkList}>{material.blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul> : <p>The synthetic fixture contains matching-stock and cost evidence. The stock owner, technical owner and buyer still need to accept the proposed quantity and exact action.</p>}
          <p className="muted small">{progress.status === 'draft' ? 'Not yet prepared for review.' : progress.status === 'stale' ? 'Inputs changed. A new review is required.' : `Review status: ${progress.status}.`}</p>
        </section>
      </div>

      <aside className={styles.detailAside} aria-label="Value and next step">
        <AIInsightsPanel materials={[material]} category={material.category} title="AI insights · this material" compact />
        <section className={styles.valuePanel} aria-labelledby="value-title">
          <div className={styles.valueHeader}><h2 id="value-title">{benefit.measure}</h2><span>Estimated</span></div>
          <dl className={styles.valueBreakdown}>
            <div><dt>{material.readiness === 'blocked' ? 'Candidate stock value' : 'Gross estimate'}</dt><dd><Money cents={benefit.grossCents} /></dd></div>
            <div><dt>Incremental costs</dt><dd>{benefit.costsCents === null ? 'Quote missing' : <Money cents={benefit.costsCents} />}</dd></div>
            <div className={styles.netValue}><dt>{material.readiness === 'blocked' ? 'Eligible benefit' : 'Net estimate'}</dt><dd>{material.readiness === 'blocked' ? 'Not eligible' : benefit.netCents === null ? 'Not evaluated' : <Money cents={benefit.netCents} />}</dd></div>
          </dl>
          {benefit.measure === 'Stock to redeploy' ? <p>Stock valuation is separate from a saving. A move alone does not reduce group stock.</p> : benefit.netCents === null ? <p>Gross effect only. Obtain the missing quote before evaluating net value.</p> : <p>{material.readiness === 'blocked' ? 'Protected stock cannot be moved. The valuation is not an available saving.' : 'Conditional on the required checks and human decisions.'}</p>}
          <div className={styles.valueStage}><span>Validated</span><strong>Unavailable</strong><span>Captured</span><strong>Unavailable</strong></div>
        </section>

        <section className={`panel ${styles.nextStep}`} aria-labelledby="next-step-title">
          <h2 id="next-step-title">Ready for a decision?</h2>
          <p>Take the quantity, cost and checks into review.</p>
          {selected && progress.status !== 'draft' && progress.status !== 'stale' && progress.status !== 'declined' ? <LinkButton href={studio.href('/review', { id: material.id })}>Continue review</LinkButton> : <Button type="button" onClick={prepareReview} disabled={studio.pending || material.readiness === 'blocked'}>Prepare review</Button>}
          {canApply ? <>
            <Link className={styles.textLink} href={studio.href('/', { scenario: 'action', applied: material.id, category: material.category })}>Preview the stock effect <Icon name="arrow-right" /></Link>
          </> : <p className={styles.scenarioNote}>{material.readiness === 'blocked' ? 'Scenario unavailable: the stock protection rule blocks this action.' : 'This recovery review has no linked purchase reduction to apply to the balance scenario.'}</p>}
          <p className={styles.localNote} role="status">{selected ? 'Included in review. ' : ''}Estimates stay conditional until checks are complete.</p>
        </section>

        <section className={styles.stockContext} aria-labelledby="stock-context-title">
          <h2 id="stock-context-title">Stock context</h2>
          <dl className={styles.metaList}><div><dt>Stock book value</dt><dd><Money cents={material.bookValueCents} /></dd></div><div><dt>Age</dt><dd>{number(material.ageDays)} days</dd></div><div><dt>Stock cover</dt><dd>{material.coverDays === null ? 'Not evaluated' : `${number(material.coverDays)} days`}</dd></div>{material.protectedQuantity !== undefined ? <div><dt>Protected quantity</dt><dd>{formatQuantity(material.protectedQuantity, material.unit)}</dd></div> : null}{material.remainingLifeDays !== undefined ? <div><dt>Remaining life</dt><dd>{number(material.remainingLifeDays)} days</dd></div> : null}{material.formatCompatibility ? <div><dt>Format compatibility</dt><dd>{material.formatCompatibility}</dd></div> : null}{material.procurementException ? <div><dt>Purchase check</dt><dd>{material.procurementException}</dd></div> : null}</dl>
          <p className="small muted">Age prompts review. Cover measures stock against demand. Neither establishes obsolescence or a captured benefit.</p>
        </section>
      </aside>
    </div>
  </div>;
}
