'use client';
import { useStudio } from '@/lib/StudioProvider';
import { getCategories, getMaterials, getScenario, getSpendSeries, filterMaterials, categoryName } from '@/lib/data';
import { money } from '@/lib/format';
import { summarizeOpportunities } from '@/lib/opportunity-metrics';
import { Icon } from '@/components/ui';
import { StockHistory } from '@/features/story/StockHistory';
import { CategoryInsights } from '@/features/category/CategoryInsights';
import { AIInsightsPanel } from '@/features/insights/AIInsightsPanel';
import { useWorkflow } from '@/lib/WorkflowProvider';
import type { CategoryScope } from '@/lib/domain';
import styles from './Overview.module.css';

export function Overview(){
 const s=useStudio(),workflow=useWorkflow(),categories=getCategories(s.zone);
 const snapshot=getScenario(s.category,s.mode,s.appliedIds,s.zone,workflow.inputs);
 const spend=getSpendSeries(s.category,s.mode,s.zone,s.appliedIds,workflow.inputs);
 const allMaterials=getMaterials(s.zone).map(workflow.effectiveMaterial);
 const candidates=filterMaterials({category:s.category,zone:s.zone}).map(workflow.effectiveMaterial);
 const total=summarizeOpportunities(allMaterials);
 const choices=[{key:'all' as CategoryScope,name:'All categories',stockCents:0},...categories];
 return <div className={styles.page}>
  <section className={styles.categorySection} aria-labelledby="overview-title">
   <div className={styles.heading}><div><h1 id="overview-title">Find the next opportunity</h1><p className={styles.subtitle}>Choose an inventory family to see its stock, pressure and next actions.</p></div><span className={styles.zone}>{s.zone==='SA'?'South Africa':'Europe'} · USD</span></div>
   <div className={styles.categories} role="group" aria-label="Filter overview by inventory family">
    {choices.map(c=>{
      const aggregate=c.key==='all'?total:summarizeOpportunities(allMaterials.filter(m=>m.category===c.key));
      const selected=s.category===c.key;
      return <button key={c.key} type="button" aria-pressed={selected} onClick={()=>s.setCategory(c.key)} className={c.key==='all'?styles.totalCategory:undefined}>
       <span className={styles.categoryLabel}><Icon name={c.key==='all'?'box':c.key==='finished'?'truck':c.key==='raw'?'recycle':c.key==='packaging'?'location':'box'}/><span>{c.name}</span><span aria-hidden="true" className={styles.selection}>{selected?'●':'○'}</span></span>
       <strong>{money(c.key==='all'?aggregate.savingsCents:c.stockCents,true)}</strong>
       <span className={styles.metricLabel}>{c.key==='all'?'Total savings opportunity':'Stock held'}</span>
       <small>{c.key==='all'?aggregate.eligibleCount+' opportunities to review':aggregate.savingsCents>0?money(aggregate.savingsCents,true)+' savings opportunity':aggregate.recoveryCents>0?money(aggregate.recoveryCents,true)+' net recovery potential':'Review stock options'}</small>
      </button>;
    })}
   </div>
   <details className={styles.counting}><summary>How the savings total is counted</summary><p>Estimated purchase cost avoided, less known action costs, counted once per material. Recovery proceeds and stock valuations are shown separately. {total.missingCosts>0?total.missingCosts+' estimates with missing costs are excluded from the net totals.':''}</p></details>
  </section>
  <StockHistory category={s.category} zone={s.zone} snapshot={snapshot} scenario={s.mode} spend={spend} onScenarioChange={s.setMode}/>
  <AIInsightsPanel materials={candidates} category={s.category} title={'AI insights · '+categoryName(s.category)} compact/>
  <CategoryInsights category={s.category} zone={s.zone} snapshot={snapshot} layout="network" opportunitiesHref={s.href('/opportunities')} onCategoryChange={s.setCategory}/>
 </div>;
}
