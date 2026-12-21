'use client';

import { Button, EmptyState, Evidence, LinkButton, SectionTitle } from '@/components/ui';
import { categoryName, filterMaterials, getCategories } from '@/lib/data';
import type { ActionKey, Material } from '@/lib/domain';
import { useStudio } from '@/lib/StudioProvider';
import { useWorkflow } from '@/lib/WorkflowProvider';
import { AIInsightsPanel } from '@/features/insights/AIInsightsPanel';
import { actionNames, JourneyHeader, MaterialTable, OpportunityValues, ScopeLine, StageRail } from './shared';
import styles from './journey.module.css';

const leverCopy: Record<ActionKey, string> = {
  'buy-less': 'Reduce or stop a purchase.',
  move: 'Put stock where it is needed.',
  recover: 'Review stock with no confirmed use.',
};

function stageGroups(rows: readonly Material[]): string {
  const groups = new Set(rows.map(material => ['Request made', 'Request approved'].includes(material.stage) ? 'Before order' : ['Order placed', 'Stock received', 'Invoice received', 'Paid'].includes(material.stage) ? 'Committed' : material.stage === 'Stock already here' ? 'Existing stock' : material.stage));
  return [...groups].join(' · ');
}

export function OpportunitiesView() {
  const studio = useStudio();
  const workflow = useWorkflow();
  const baseFilter = { zone: studio.zone, plant: studio.plant, query: studio.search };
  const scopeRows = filterMaterials({ ...baseFilter, category: studio.category }).map(workflow.effectiveMaterial);
  const stageRows = scopeRows.filter(material => studio.stage === 'all' || material.stage === studio.stage);
  const rows = stageRows.filter(material => studio.action === 'all' || material.action === studio.action);
  const actions: readonly ActionKey[] = studio.category === 'finished' ? ['move', 'recover'] : ['buy-less', 'move', 'recover'];
  const categories = getCategories(studio.zone).filter(category => studio.category === 'all' || category.key === studio.category);
  const hasFilter = studio.stage !== 'all' || studio.action !== 'all';
  const selectedTitle = studio.stage === 'all' ? 'Materials to act on' : `${studio.stage}: materials to act on`;

  return <div className={`${styles.journey} ${styles.network} ${styles.opportunityPage} ${studio.presenting ? styles.presenting : ''}`}>
    <JourneyHeader title="Opportunities" detail="Choose a stage, choose an action, then review the material.">
      {studio.reviewIds.length ? <LinkButton href={studio.href('/review')} intent="secondary">Continue review ({studio.reviewIds.length})</LinkButton> : null}
    </JourneyHeader>

    <StageRail />

    <section className={styles.leverPanel} aria-labelledby="opportunity-levers-title">
      <div className={styles.leverHeading}><div><h2 id="opportunity-levers-title">{studio.category === 'finished' ? 'Ways to act' : 'Three ways to act'}</h2><p role="status">{rows.length} matching {rows.length === 1 ? 'material' : 'materials'} below{studio.stage === 'all' ? '.' : ` · ${studio.stage}.`}</p></div>{hasFilter ? <Button type="button" intent="quiet" onClick={() => studio.setOpportunityFilter(studio.category, 'all', 'all')}>Clear stage and action</Button> : null}</div>
      <div className={styles.leverChoices}>
        {actions.map(action => {
          const available = stageRows.filter(material => material.action === action);
          const appliesAt = scopeRows.filter(material => material.action === action);
          return <button type="button" className={styles.leverChoice} key={action} aria-pressed={studio.action === action} disabled={available.length === 0 && studio.action !== action} onClick={() => studio.setOpportunityFilter(studio.category, studio.action === action ? 'all' : action)}>
            <span className={styles.leverName}>{actionNames[action]}</span><span>{leverCopy[action]}</span>{available.length ? <OpportunityValues rows={available} /> : null}<small>{appliesAt.length ? stageGroups(appliesAt) : 'No action in this scope'}</small><strong>{available.length ? `${available.length} ${available.length === 1 ? 'material' : 'materials'}${studio.stage !== 'all' ? ' at this stage' : ''}` : 'Unavailable at this stage'}</strong>
          </button>;
        })}
      </div>
      <div className={styles.matrixScroll} role="region" aria-label="Category and action estimates" tabIndex={0}>
        <table className={`${styles.matrix} ${styles.opportunityMatrix}`}>
          <caption>Estimated savings use known net purchase avoidance. Recovery and stock value remain separate.</caption>
          <thead><tr><th scope="col">Category</th>{actions.map(action => <th scope="col" key={action}>{actionNames[action]}</th>)}</tr></thead>
          <tbody>{categories.map(category => <tr key={category.key}><th scope="row">{category.name}</th>{actions.map(action => {
            const cellRows = filterMaterials({ ...baseFilter, category: category.key, action, stage: studio.stage }).map(workflow.effectiveMaterial);
            const selected = studio.category === category.key && studio.action === action;
            return <td key={action} data-selected={selected || undefined}>
              {cellRows.length ? <button type="button" className={styles.matrixFilter} aria-pressed={selected} aria-label={`${category.name}: ${actionNames[action]}`} aria-describedby={`opportunity-value-${category.key}-${action}`} onClick={() => studio.setOpportunityFilter(category.key, action)}><span id={`opportunity-value-${category.key}-${action}`}><OpportunityValues rows={cellRows} /><span className={styles.matrixCount}>{cellRows.length} {cellRows.length === 1 ? 'material' : 'materials'}</span></span></button> : <span className={styles.matrixEmpty}>No action at this stage</span>}
            </td>;
          })}</tr>)}</tbody>
        </table>
      </div>
    </section>

    <div className={styles.opportunityResults}>
      <section className={`panel ${styles.listPanel}`} aria-label="Materials behind the selected action">
        <SectionTitle title={selectedTitle} detail={studio.action === 'all' ? `All actions · ${categoryName(studio.category)}` : leverCopy[studio.action]} />
        <ScopeLine count={rows.length} />
        {rows.length ? <MaterialTable rows={rows} caption="Select a material name to inspect its recommendation." /> : <EmptyState title="No materials match this action" detail="Adjust the stage and action above, or change the category, plant or search." />}
      </section>
      <aside className={styles.opportunityInsight} aria-label="Insights for the current materials"><AIInsightsPanel materials={rows} category={studio.category} title="What matters here" compact /></aside>
    </div>

    <Evidence title="How value is counted"><p>Savings are the purchase reduction less known incremental costs. A missing cost quote leaves savings unevaluated. Recovery estimates and stock to move use their own measures; they are never added to savings.</p><p>Each material is counted at one process stage. Finance validation and captured value are unavailable.</p></Evidence>
  </div>;
}
