'use client';

import { LinkButton } from '@/components/ui';
import { filterMaterials } from '@/lib/data';
import { useStudio } from '@/lib/StudioProvider';
import { ActionSelector, JourneyHeader, MaterialFilters, MaterialTable, ScopeLine } from './shared';
import { AIInsightsPanel } from '@/features/insights/AIInsightsPanel';
import styles from './journey.module.css';

export function MaterialsView() {
  const studio = useStudio();
  const rows = filterMaterials({ zone: studio.zone, stage: studio.stage, category: studio.category, action: studio.action, plant: studio.plant, query: studio.search });
  return <div className={`${styles.journey} ${styles[studio.layout]} ${studio.presenting ? styles.presenting : ''}`}>
    <JourneyHeader title="Materials" detail="Find a material. Understand the stock, the need and the next decision.">
      <LinkButton intent="secondary" href={studio.href('/opportunities')}>Compare opportunities</LinkButton>
    </JourneyHeader>
    <section className={`panel ${styles.materialsPanel}`} aria-label="Explore materials">
      <MaterialFilters />
      <div className={styles.materialsToolbar}><ActionSelector /><ScopeLine count={rows.length} /></div>
    </section>
    {studio.stage !== 'all' ? <p className={styles.scopeLine}>Purchase stage: {studio.stage}</p> : null}
    <div className={styles.journeyColumns}><section className={`panel ${styles.listPanel}`}><MaterialTable rows={rows} caption="Materials, proposed actions and estimated effects" /></section><AIInsightsPanel materials={rows} category={studio.category} title="AI insights · selected materials" compact /></div>
    <p className={styles.bottomNote}>Ready for review: the supporting checks are present. Human decisions still come next.</p>
  </div>;
}
