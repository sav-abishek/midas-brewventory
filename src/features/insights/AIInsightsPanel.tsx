'use client';

import { useId } from 'react';
import Link from 'next/link';
import type { CategoryScope, Material } from '../../lib/domain';
import { formatQuantity, number } from '../../lib/format';
import { getBenefit } from '../../lib/data';
import { useStudio } from '../../lib/StudioProvider';
import { useWorkflow } from '../../lib/WorkflowProvider';
import { getCategoryReviewCheck, getEmptyInsight, getReviewChecks } from '../../lib/policy-insights';
import styles from './AIInsightsPanel.module.css';

interface AIInsightsPanelProps {
  materials: readonly Material[];
  category: CategoryScope;
  title?: string;
  compact?: boolean;
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const amount = (cents: number) => currency.format(cents / 100);

function chooseMaterial(materials: readonly Material[]): Material | null {
  if (materials.length === 1) return materials[0] ?? null;
  const available = materials.filter((material) => material.readiness !== 'blocked');
  const ready = available.filter((material) => material.readiness === 'ready');
  const candidates = ready.length > 0 ? ready : available;
  let selected: Material | null = null;
  let highest = Number.NEGATIVE_INFINITY;
  for (const material of candidates) {
    const net = getBenefit(material).netCents ?? Number.NEGATIVE_INFINITY;
    if (selected === null || net > highest || (net === highest && material.id.localeCompare(selected.id, 'en') < 0)) {
      selected = material;
      highest = net;
    }
  }
  return selected;
}

function nextStep(material: Material, available: number): string {
  const quantity = formatQuantity(material.proposedQuantity, material.unit);
  if (material.readiness === 'blocked') return 'Keep protected stock in place and resolve the release blocker.';
  if (material.proposedQuantity === 0) return 'Choose a quantity before preparing the review.';
  if (material.proposedQuantity > available) return 'Resolve the available-stock shortfall before preparing the review.';
  if (material.action === 'recover') return `Review recovery of ${quantity}; confirm the route and owner decision.`;
  if (material.action === 'buy-less') return `Review using ${quantity} already at ${material.plant} before ordering.`;
  return `Review moving ${quantity} to ${material.plant}${material.avoidsPurchase ? ' and reducing the linked purchase' : ''}.`;
}

function financialFact(material: Material): string {
  if (material.readiness === 'blocked') return 'Blocked stock is excluded from purchase-avoidance projections.';
  if (material.proposedQuantity === 0) return 'No action quantity is included in this review.';
  const benefit = getBenefit(material);
  if (benefit.measure === 'Stock to redeploy') return `${amount(benefit.grossCents)} stock value to move; no purchase avoidance.`;
  if (benefit.netCents === null) return `${amount(benefit.grossCents)} gross ${material.action === 'recover' ? 'recovery' : 'purchase effect'}; costs and net value need review.`;
  return `${amount(benefit.netCents)} estimated net ${material.action === 'recover' ? 'recovery' : 'purchase avoidance'} after ${amount(benefit.costsCents ?? 0)} costs.`;
}

export function AIInsightsPanel({ materials, category, title = 'AI insights', compact = false }: AIInsightsPanelProps) {
  const headingId = useId();
  const { href } = useStudio();
  const workflow = useWorkflow();
  const scoped = materials.length === 1 ? materials : materials.filter((material) => category === 'all' || material.category === category);
  const material = chooseMaterial(scoped.map((item) => workflow.effectiveMaterial(item)));
  const className = `${styles.panel}${compact ? ` ${styles.compact}` : ''}`;

  if (material === null) return <section className={className} aria-labelledby={headingId}>
    <h2 id={headingId} className={styles.title}>{title}</h2>
    <p className={styles.empty}>{getEmptyInsight(category)}</p>
  </section>;

  const protectedQuantity = Math.max(0, material.protectedQuantity ?? 0);
  const available = Math.max(0, material.stockQuantity - protectedQuantity);
  const checks = getReviewChecks(material);
  const stockFact = material.category === 'finished' && material.remainingLifeDays !== undefined
    ? `${material.remainingLifeDays} days remaining; ${formatQuantity(material.requiredQuantity, material.unit)} required at the receiving plant.`
    : `${formatQuantity(available, material.unit)} available; ${number(protectedQuantity)} protected.`;

  return <section className={className} aria-labelledby={headingId}>
    <h2 id={headingId} className={styles.title}>{title}</h2>
    <p className={styles.material}>
      {materials.length === 1 ? material.name : <Link href={href(`/materials/${encodeURIComponent(material.id)}`, { category: material.category })}>{material.name}</Link>}
    </p>
    <p className={styles.nextStep}>{nextStep(material, available)}</p>
    <ul className={styles.facts}>
      <li>{financialFact(material)}</li>
      <li>{stockFact}</li>
      <li>{getCategoryReviewCheck(material.category)}</li>
    </ul>
    <details className={styles.details} key={material.id}>
      <summary>Review questions and cost details</summary>
      <div className={styles.detailContent}>
        <dl className={styles.inputs}>
          <div><dt>Current quantity</dt><dd>{formatQuantity(material.proposedQuantity, material.unit)}</dd></div>
          <div><dt>{material.action === 'recover' ? 'Recovery price / unit' : 'Value / unit'}</dt><dd>{amount(material.unitPriceCents)}</dd></div>
          <div><dt>Current action costs</dt><dd>{material.costsCents === null ? 'Not yet available' : amount(material.costsCents)}</dd></div>
        </dl>
        {material.formatCompatibility ? <p>{material.formatCompatibility}</p> : null}
        {material.blockers.length > 0 ? <p><strong>Open checks</strong> {material.blockers.join(' ')}</p> : null}
        {checks.length > 0 && <ol className={styles.references}>{checks.map((check) => <li key={check.title}>
          <p className={styles.sourceTitle}>{check.title}</p>
          <p>{check.question}</p>
        </li>)}</ol>}
      </div>
    </details>
  </section>;
}
