'use client';

import { useId } from 'react';
import { SegmentedControl } from '@/components/reactbits/SegmentedControl';
import type { CategoryScope, Scenario, ScenarioSnapshot, SpendPoint, StoryLayout } from '@/lib/domain';
import { cx, money } from '@/lib/format';
import { balanceEvent, LinkedChart } from './LinkedChart';
import styles from './InventoryStory.module.css';

export interface InventoryStoryProps {
  snapshot: ScenarioSnapshot;
  scenario: Scenario;
  layout: StoryLayout;
  onScenarioChange: (value: Scenario) => void;
  onLayoutChange: (value: StoryLayout) => void;
  exploreHref: string;
  spend?: readonly SpendPoint[];
  category?: CategoryScope;
}

const scenarioOptions: readonly { value: Scenario; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'risk', label: 'More coming in' },
  { value: 'action', label: 'With actions' },
];

const scenarioCopy: Record<Scenario, { title: string; closing: string }> = {
  normal: {
    title: 'Stock flows in. Plants use it.',
    closing: 'Stock at day 90',
  },
  risk: {
    title: 'More coming in. Stock builds up.',
    closing: 'Stock with no action',
  },
  action: {
    title: 'Less buying. Lower stock.',
    closing: 'Stock with actions',
  },
};

const finishedGoodsCopy: Record<Scenario, { title: string; closing: string }> = {
  normal: { title: 'Production replenishes dispatched stock.', closing: 'Stock at day 90' },
  risk: { title: 'Supply is outpacing demand.', closing: 'Stock with no action' },
  action: { title: 'Match stock to verified demand.', closing: 'Network stock in this scenario' },
};

function dayLabel(day: number, short = false): string {
  if (day === 0) return 'Today';
  if (short) return day < 0 ? `${day}d` : `+${day}d`;
  return day < 0 ? `${Math.abs(day)} days ago` : `Day ${day}`;
}

function ProcurementRail({ scenario, category = 'all' }: Pick<InventoryStoryProps, 'scenario' | 'category'>) {
  if (category === 'finished') {
    return (
      <aside className={styles.procurementRail} aria-label="Production and dispatch flow">
        <div className={styles.railHeading}><h3>From plant to demand</h3></div>
        <ol className={styles.purchaseStages}>
          <li><span className={styles.stageCode}>1</span><div><h4>Made</h4><p>Production enters stock.</p></div></li>
          <li className={styles.openStage}><span className={styles.stageCode}>2</span><div><h4>In stock</h4><p>Find verified demand.</p><span className={styles.windowLabel}>Match here</span></div></li>
          <li><span className={styles.stageCode}>3</span><div><h4>Sent</h4><p>Dispatch against demand.</p></div></li>
          <li><span className={styles.stageCode}>4</span><div><h4>Delivered</h4><p>Confirm delivery.</p></div></li>
        </ol>
        <p className={styles.railNote}>Reallocation needs human review.</p>
      </aside>
    );
  }
  return (
    <aside className={styles.procurementRail} aria-label="Purchase decision window">
      <div className={styles.railHeading}>
        <h3>Where to intervene</h3>
      </div>
      <ol className={styles.purchaseStages}>
        <li className={styles.openStage}>
          <span className={styles.stageCode}>PR</span>
          <div><h4>Purchase request</h4><p>Check stock first.</p><span className={styles.windowLabel}>Act here</span></div>
        </li>
        <li>
          <span className={styles.stageCode}>PO</span>
          <div><h4>Purchase order</h4><p>Can the order change?</p></div>
        </li>
        <li>
          <span className={styles.stageCode}>GR</span>
          <div><h4>Goods receipt</h4><p>New stock arrives.</p></div>
        </li>
      </ol>
      <p className={styles.railNote}>
        {scenario === 'action' ? 'Human review pending' : 'One purchase. Three stages.'}
      </p>
    </aside>
  );
}

function EditorialSequence({ snapshot, scenario, category = 'all' }: Pick<InventoryStoryProps, 'snapshot' | 'scenario' | 'category'>) {
  if (category === 'finished') {
    return (
      <ol className={styles.editorialSequence} aria-label="Finished goods production and demand scenario">
        <li><span className={styles.sequenceMarker}>1</span><div><h3>Stock today</h3><p>{money(snapshot.openingCents, true)} already in the network.</p></div></li>
        <li><span className={styles.sequenceMarker}>2</span><div><h3>Production and dispatch</h3><p>{money(snapshot.receiptsCents, true)} in · {money(snapshot.consumptionCents, true)} dispatched.</p></div></li>
        <li><span className={styles.sequenceMarker}>3</span><div><h3>Match verified demand</h3><p>Internal moves alone leave network stock unchanged.</p></div></li>
      </ol>
    );
  }
  return (
    <ol className={styles.editorialSequence} aria-label="How the inventory scenario works">
      <li><span className={styles.sequenceMarker}>1</span><div><h3>Stock today</h3><p>{money(snapshot.openingCents, true)} already in the network.</p></div></li>
      <li><span className={styles.sequenceMarker}>2</span><div><h3>The next 90 days</h3><p>{money(snapshot.receiptsCents, true)} in · {money(snapshot.consumptionCents, true)} used.</p></div></li>
      <li><span className={styles.sequenceMarker}>3</span><div><h3>Review before buying</h3><p>{scenario === 'action' ? `${money(snapshot.avoidedReceiptsCents, true)} less coming in. Approval pending.` : 'Find a usable alternative.'}</p></div></li>
    </ol>
  );
}

function NetworkSchematic({ snapshot, scenario, category = 'all' }: Pick<InventoryStoryProps, 'snapshot' | 'scenario' | 'category'>) {
  const headingId = useId();
  if (category === 'finished') {
    return (
      <aside className={styles.networkPanel} aria-labelledby={headingId}>
        <h3 id={headingId}>Stock → demand → dispatch</h3>
        <ol className={styles.networkRoute}>
          <li><span className={styles.networkNumber}>1</span><div><span className={styles.networkRole}>Source</span><h4>Finished stock</h4><strong>{money(snapshot.openingCents, true)}</strong><p>Check usable stock and shelf life.</p></div></li>
          <li><span className={styles.networkNumber}>2</span><div><span className={styles.networkRole}>Demand</span><h4>Planned dispatch over 90 days</h4><strong>{money(snapshot.consumptionCents, true)}</strong><p>Verify demand and delivery timing.</p></div></li>
          <li className={styles.networkAction}><span className={styles.networkNumber}>3</span><div><span className={styles.networkRole}>Demand review</span><h4>Reallocate to verified demand</h4><p>Internal moves alone do not lower network stock.</p></div></li>
        </ol>
      </aside>
    );
  }
  return (
    <aside className={styles.networkPanel} aria-labelledby={headingId}>
      <h3 id={headingId}>Stock → need → action</h3>
      <ol className={styles.networkRoute}>
        <li><span className={styles.networkNumber}>1</span><div><span className={styles.networkRole}>Source</span><h4>Network stock</h4><strong>{money(snapshot.openingCents, true)}</strong><p>Check what is usable.</p></div></li>
        <li><span className={styles.networkNumber}>2</span><div><span className={styles.networkRole}>Receiving need</span><h4>Planned use over 90 days</h4><strong>{money(snapshot.consumptionCents, true)}</strong><p>Confirm need and timing.</p></div></li>
        <li className={styles.networkAction}><span className={styles.networkNumber}>3</span><div><span className={styles.networkRole}>Buyer review</span><h4>{scenario === 'action' ? 'Less incoming stock' : 'Use before buying'}</h4>{scenario === 'action' ? <strong>{money(snapshot.avoidedReceiptsCents, true)}</strong> : null}<p>Human review pending.</p></div></li>
      </ol>
    </aside>
  );
}

function ScenarioEvidence({ snapshot, scenario, spend = [], category = 'all' }: Pick<InventoryStoryProps, 'snapshot' | 'scenario' | 'spend' | 'category'>) {
  return (
    <details className={styles.evidence}>
      <summary>Evidence, values and assumptions</summary>
      <div className={styles.evidenceContent}>
        <p>{category === 'finished'
          ? 'Fictional, deterministic values in USD. Closing finished stock = opening stock + production receipts − dispatch. The With actions view models no reduction from internal moves: the same network stock remains. The forecast covers the next 90 days; it does not measure stock age.'
          : 'Fictional, deterministic values in USD. Closing stock = opening stock + incoming receipts − consumption − avoided receipts. The forecast covers the next 90 days; it does not measure the age of stock.'}</p>
        <dl className={styles.exactValues}>
          <div><dt>Opening stock</dt><dd>{money(snapshot.openingCents)}</dd></div>
          <div><dt>{category === 'finished' ? 'Production receipts' : 'Incoming receipts, before intervention'}</dt><dd>{money(snapshot.receiptsCents)}</dd></div>
          <div><dt>{category === 'finished' ? 'Planned dispatch' : 'Consumption'}</dt><dd>{money(snapshot.consumptionCents)}</dd></div>
          <div><dt>Avoided receipts</dt><dd>{money(snapshot.avoidedReceiptsCents)}</dd></div>
          <div><dt>Closing balance</dt><dd>{money(snapshot.closingCents)}</dd></div>
        </dl>
        <div className={styles.tableScroll} role="region" aria-label="Complete inventory trend values" tabIndex={0}>
          <table>
            <caption>Complete inventory balance series · USD · synthetic scenario</caption>
            <thead><tr><th scope="col">Relative day</th><th scope="col">History</th><th scope="col">Without intervention</th>{scenario === 'action' ? <th scope="col">With intervention</th> : null}<th scope="col">Movement</th></tr></thead>
            <tbody>{snapshot.series.map((point, index) => (
              <tr key={point.day}>
                <th scope="row">{dayLabel(point.day)}</th>
                <td>{point.historicalCents === null ? 'Not applicable' : money(point.historicalCents)}</td>
                <td>{point.baselineCents === null ? 'Not applicable' : money(point.baselineCents)}</td>
                {scenario === 'action' ? <td>{point.proposedCents === null ? 'Not applicable' : money(point.proposedCents)}</td> : null}
                <td>{balanceEvent(snapshot.series, index, category).label}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {spend.length > 0 ? <div className={styles.tableScroll} role="region" aria-label="Complete spend series" tabIndex={0}><table><caption>Spend by supplied period · USD · independent of stock value</caption><thead><tr><th scope="col">Period</th><th scope="col">Relative day</th><th scope="col">Actual</th><th scope="col">Budget</th><th scope="col">Forecast</th></tr></thead><tbody>{spend.map((point) => <tr key={point.day}><th scope="row">{point.period}</th><td>{dayLabel(point.day)}</td><td>{point.actualCents === null ? 'Not applicable' : money(point.actualCents)}</td><td>{money(point.budgetCents)}</td><td>{point.projectedCents === null ? 'Not applicable' : money(point.projectedCents)}</td></tr>)}</tbody></table></div> : null}
        <p className={styles.evidenceLimit}>The shaded inventory guide is the supplied historical range, not a policy threshold. Inventory uses a focused value scale; spend starts at zero. The inspector shows an exact stock point and the closest supplied spend period, named alongside it. {category === 'finished' ? 'Production receipt steps and dispatch intervals follow changes in the supplied stock series. Reallocation requires verified demand and human review; no purchase-avoidance benefit is modeled for finished goods.' : 'Receipt steps and consumption intervals follow changes in the supplied stock series. PR, PO and GR are stages of one purchase and must not be added together. Purchase avoidance is estimated.'} These aggregate scenarios do not allocate stock to individual plants. Moving stock alone does not reduce group inventory. Finance validation and capture are unavailable.</p>
      </div>
    </details>
  );
}

export function InventoryStory({ snapshot, scenario, layout, onScenarioChange, exploreHref, spend = [], category = 'all' }: InventoryStoryProps) {
  const controlId = useId();
  const copy = category === 'finished' ? finishedGoodsCopy[scenario] : scenarioCopy[scenario];
  const lastDay = Math.max(0, ...snapshot.series.map((point) => point.day));
  const change = snapshot.closingCents - snapshot.openingCents;

  return (
    <section className={cx(styles.story, styles[layout])} aria-labelledby={`${controlId}-heading`} data-story-layout={layout}>
      <div className={styles.controls}>
        <SegmentedControl
          className={cx(styles.scenarioControl)}
          label="Scenario"
          value={scenario}
          options={scenarioOptions}
          name={`${controlId}-scenario`}
          onChange={(value) => {
            if (value === 'normal' || value === 'risk' || value === 'action') onScenarioChange(value);
          }}
        />
      </div>
      <div className={styles.storySurface}>
        <div className={styles.storyBody}>
          <div className={styles.chartPanel}>
            <div className={styles.chartHeading}>
              <h2 id={`${controlId}-heading`}>{copy.title}</h2>
              <div className={styles.closingValue}>
                <span>{copy.closing}</span>
                <strong>{money(snapshot.closingCents, true)}</strong>
                <span>{lastDay > 0 ? `Day ${lastDay}` : 'Current scenario'} · {change === 0 ? 'unchanged from today' : `${money(Math.abs(change), true)} ${change > 0 ? 'above' : 'below'} today`}</span>
              </div>
            </div>
            <LinkedChart snapshot={snapshot} scenario={scenario} spend={spend} category={category} />
          </div>
          {layout === 'flow' ? <ProcurementRail scenario={scenario} category={category} /> : null}
          {layout === 'network' ? <NetworkSchematic snapshot={snapshot} scenario={scenario} category={category} /> : null}
        </div>
        {layout === 'editorial' ? <EditorialSequence snapshot={snapshot} scenario={scenario} category={category} /> : null}
        <div className={styles.insight}>
          <p role="status" aria-atomic="true">{category === 'finished'
            ? scenario === 'action'
              ? <><strong>Match stock to verified demand.</strong> Internal moves alone leave network stock unchanged.</>
              : scenario === 'risk'
                ? <><strong>Production is outrunning dispatch.</strong> Check demand before adding more stock.</>
                : <><strong>Production replenishes dispatched stock.</strong></>
            : scenario === 'action'
            ? <><strong>{money(snapshot.avoidedReceiptsCents, true)} less coming in.</strong> Estimated · human review pending.</>
            : scenario === 'risk'
              ? <><strong>Check before the next purchase.</strong></>
              : <><strong>Use what is already here.</strong></>}
          </p>
          <a className={styles.exploreLink} href={exploreHref}>Explore opportunities<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" /></svg></a>
        </div>
        <ScenarioEvidence snapshot={snapshot} scenario={scenario} spend={spend} category={category} />
      </div>
    </section>
  );
}
