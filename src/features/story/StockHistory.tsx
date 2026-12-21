'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ForecastSimulation } from './ForecastSimulation';
import type { CategoryScope, Scenario, ScenarioSnapshot, SpendPoint, Zone } from '@/lib/domain';
import { getInventoryHistory } from '@/lib/inventory-history';
import type { InventoryHistoryMonth } from '@/lib/inventory-history';
import { cx, money } from '@/lib/format';
import styles from './StockHistory.module.css';

export interface StockHistoryProps {
  category: CategoryScope;
  zone: Zone;
  snapshot: ScenarioSnapshot;
  scenario: Scenario;
  spend: readonly SpendPoint[];
  onScenarioChange: (scenario: Scenario) => void;
}

const rangeMoney = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
const signedMoney = (cents: number, compact = false) => `${cents > 0 ? '+' : cents < 0 ? '−' : ''}${money(Math.abs(cents), compact)}`;
const rangeLabel = (point: InventoryHistoryMonth) => point.position === 'within' ? 'Within expected range' : `${point.position === 'above' ? 'Above' : 'Below'} expected range`;

function HistoryTable({ months, spend, finished }: { months: readonly InventoryHistoryMonth[]; spend: readonly SpendPoint[]; finished: boolean }) {
  return <details className={styles.evidence}>
    <summary>About this history and complete values</summary>
    <div className={styles.evidenceBody}>
      <p>Wholly fictional studio history, October 2025–24 September 2026. September is the current partial month. The latest stock matches the selected category and zone fixture. The expected line and range are illustrative planning guides, not approved stock policy. Scenario switches never rewrite history.</p>
      <p>Closing stock = opening stock + {finished ? 'production receipts' : 'receipts'} + transfers in − transfers out − {finished ? 'dispatch' : 'use'} − write-offs. Internal transfers stay within the selected zone/category, so the in and out amounts cancel. G marks a receipt, I a linked invoice and W a write-off. An invoice has no stock effect and is never added to receipts.</p>
      <p>Above-range differences use the upper edge; below-range differences use the lower edge. The 12-month median averages the two middle observed stock values after sorting; it is separate from the illustrative expected curve and range. The inventory line uses a focused scale; movement and spend charts start at zero. Spend is a separate measure and must not be added to stock value. Source: STUDIO-HISTORY-2026-09-24; USD cents, summed before formatting.</p>
      <p>The March surplus and following April/May write-offs form an authored historical association, not proof that surplus caused the loss. Annual historical use equals four forward 90-day consumption periods. Raw-material use for Apr–Sep also matches the physical consumption chart at the representative book cost. Shelf-life-sensitive categories have earlier, larger illustrative write-offs; spares have a smaller write-off after two months. September flags a possible future write-off risk only: no future write-off amount or inevitable loss is assumed.</p>
      <div className={styles.tableScroll} role="region" aria-label="Complete monthly stock and movement values" tabIndex={0}>
        <table><caption>Monthly stock reconciliation · USD</caption><thead><tr><th scope="col">Month</th><th scope="col">Opening</th><th scope="col">Receipts +</th><th scope="col">Transfer in +</th><th scope="col">Transfer out −</th><th scope="col">{finished ? 'Dispatch −' : 'Use −'}</th><th scope="col">Write-off −</th><th scope="col">Closing</th><th scope="col">Expected</th><th scope="col">Lower edge</th><th scope="col">Upper edge</th><th scope="col">Range difference</th><th scope="col">Invoice · no stock effect</th></tr></thead>
          <tbody>{months.map((point) => <tr key={point.month}><th scope="row">{point.label}{point.current ? ' · current' : ''}</th><td>{money(point.openingCents)}</td><td>{money(point.receiptsCents)}</td><td>{money(point.transferInCents)}</td><td>{money(point.transferOutCents)}</td><td>{money(point.consumptionCents)}</td><td>{money(point.writeOffCents)}</td><td>{money(point.stockCents)}</td><td>{money(point.expectedCents)}</td><td>{money(point.lowerCents)}</td><td>{money(point.upperCents)}</td><td>{signedMoney(point.differenceCents)}</td><td>{point.invoiceCents > 0 ? money(point.invoiceCents) : 'None'}</td></tr>)}</tbody>
        </table>
      </div>
      <div className={styles.tableScroll} role="region" aria-label="Supplied actual, budget and future spend values" tabIndex={0}>
        <table><caption>Historical actual and budget spend · supplied periods · USD</caption><thead><tr><th scope="col">Period</th><th scope="col">Actual</th><th scope="col">Budget</th></tr></thead><tbody>{spend.filter((point) => point.day <= 0).map((point) => <tr key={point.day}><th scope="row">{point.period} 26</th><td>{point.actualCents === null ? 'Not supplied' : money(point.actualCents)}</td><td>{money(point.budgetCents)}</td></tr>)}</tbody></table>
      </div>
      <p>The future comparison uses a separate illustrative incoming-supply schedule. Sample human reviews are not real approvals; Finance validation and captured value are unavailable.</p>
    </div>
  </details>;
}

export function StockHistory({ category, zone, spend }: StockHistoryProps) {
  const history = getInventoryHistory(category, zone);
  const months = history.months;
  const latest = months.at(-1);
  const id = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(860);
  const [selectedIndex, setSelectedIndex] = useState(11);
  const [lowerView, setLowerView] = useState<'movements' | 'spend'>('movements');
  const finished = category === 'finished';

  useEffect(() => {
    const element = containerRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(300, Math.round(entry.contentRect.width)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (!latest) return <section className={styles.history}><h2>No stock history in this scope</h2><p>Choose another category or zone.</p></section>;
  const selected = months[selectedIndex] ?? latest;
  const march = months[5];
  const laterWriteOffs = months.slice(6, 8).reduce((total, point) => total + point.writeOffCents, 0);
  const selectedFollowUp = selected.current && selected.position === 'above'
    ? 'Future write-off risk to review; no future loss is assumed.'
    : selected.month === '2026-03' && selected.position === 'above'
      ? `${money(laterWriteOffs)} written off in Apr–May afterward. Association in this example, not proof of cause.`
      : (selected.month === '2026-04' || selected.month === '2026-05') && selected.writeOffCents > 0
        ? `${money(selected.writeOffCents)} written off after the March surplus. This sequence does not establish cause.`
        : selected.cause;
  const compact = width < 560;
  const left = compact ? 60 : 72;
  const right = 14;
  const plotWidth = width - left - right;
  const monthWidth = plotWidth / months.length;
  const x = (index: number) => left + monthWidth * (index + 0.5);
  const stockTop = 32;
  const stockBottom = 292;
  const eventY = 326;
  const movementTop = 377;
  const movementZero = 427;
  const movementBottom = 477;
  const height = 515;
  const stockMin = Math.min(...months.flatMap((point) => [point.stockCents, point.lowerCents]));
  const stockMax = Math.max(1, ...months.flatMap((point) => [point.stockCents, point.upperCents]));
  const stockSpan = Math.max(1, stockMax - stockMin);
  const tickStep = Math.max(1, 10 ** Math.floor(Math.log10(stockSpan)) / 10);
  const floor = Math.max(0, Math.floor((stockMin - stockSpan * 0.08) / tickStep) * tickStep);
  const ceiling = Math.max(floor + 1, Math.ceil((stockMax + stockSpan * 0.08) / tickStep) * tickStep);
  const orderedStocks = months.map((point) => point.stockCents).toSorted((a, b) => a - b);
  const middle = Math.floor(orderedStocks.length / 2);
  const medianCents = orderedStocks.length % 2 === 0
    ? ((orderedStocks[middle - 1] ?? 0) + (orderedStocks[middle] ?? 0)) / 2
    : orderedStocks[middle] ?? 0;
  const stockY = (value: number) => stockBottom - (value - floor) / (ceiling - floor) * (stockBottom - stockTop);
  const stockPath = (field: 'stockCents' | 'expectedCents' | 'lowerCents' | 'upperCents') => months.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${stockY(point[field]).toFixed(1)}`).join(' ');
  const rangePath = `${stockPath('upperCents')} ${[...months].reverse().map((point, index) => `L${x(months.length - index - 1).toFixed(1)},${stockY(point.lowerCents).toFixed(1)}`).join(' ')} Z`;
  const movementMax = Math.max(1, ...months.flatMap((point) => [point.receiptsCents, point.transferInCents, point.transferOutCents, point.consumptionCents, point.writeOffCents])) * 1.08;
  const movementY = (value: number) => movementZero - value / movementMax * (movementZero - movementTop);
  const actualSpend = spend.filter((point) => point.day <= 0 && point.actualCents !== null);
  const spendForMonth = (monthName: string) => actualSpend.find((point) => point.period.slice(0, 3).toLowerCase() === monthName.toLowerCase());
  const spendMax = Math.max(1, ...actualSpend.flatMap((point) => [point.actualCents ?? 0, point.budgetCents])) * 1.1;
  const spendY = (value: number) => movementBottom - value / spendMax * (movementBottom - movementTop);
  const selectedSpend = spendForMonth(selected.monthName);
  const barWidth = Math.max(1.5, Math.min(8, monthWidth / 7));

  return <section className={styles.history} aria-labelledby={`${id}-heading`}>
    <div className={styles.heading}><h2 id={`${id}-heading`}>Stock and unusual changes</h2><span>Oct 25 – Sep 26 · 12 months</span></div>
    <dl className={styles.headlines}>
      <div><dt>Latest stock <span>· Sep 26</span></dt><dd>{money(latest.stockCents, true)}</dd></div>
      <div><dt>Expected range</dt><dd>{rangeMoney(latest.lowerCents)} <span className={styles.rangeSeparator}>–</span> {rangeMoney(latest.upperCents)}</dd></div>
      <div><dt>{rangeLabel(latest)}</dt><dd className={latest.position === 'above' ? styles.aboveValue : latest.position === 'below' ? styles.belowValue : ''}>{signedMoney(latest.differenceCents, true)}</dd></div>
    </dl>
    <div className={styles.legend} aria-label="Stock chart legend"><span><i className={styles.stockKey} />Stock</span><span><i className={styles.expectedKey} />Expected</span><span><i className={styles.bandKey} />Expected range</span><span><i className={styles.medianKey} />12-month median</span><span><svg viewBox="0 0 12 12" aria-hidden="true"><path className={styles.aboveMarker} d="M6 1 11 11H1Z" /></svg>Above range</span><span><svg viewBox="0 0 12 12" aria-hidden="true"><path className={styles.belowMarker} d="M1 1h10L6 11Z" /></svg>Below range</span></div>
    <div className={styles.association} aria-label="Surplus and later write-off examples"><button type="button" onClick={() => setSelectedIndex(5)} aria-pressed={selectedIndex === 5}>Mar surplus {march ? signedMoney(march.differenceCents, true) : ''} <span aria-hidden="true">→</span> Apr–May write-offs {money(laterWriteOffs, true)}</button><button type="button" onClick={() => setSelectedIndex(11)} aria-pressed={selectedIndex === 11}>Sep surplus <span aria-hidden="true">→</span> future risk only</button></div>
    <div ref={containerRef} className={styles.chartContainer}>
      <svg className={styles.chart} viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={`${id}-chart-title ${id}-chart-desc`} onPointerMove={(event) => {
        if (event.pointerType === 'touch' && event.buttons === 0) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        const pointerX = (event.clientX - bounds.left) * width / bounds.width;
        setSelectedIndex(Math.max(0, Math.min(months.length - 1, Math.floor((pointerX - left) / monthWidth))));
      }}>
        <title id={`${id}-chart-title`}>{'Monthly stock, expected range, events and reconciled movements'}</title>
        <desc id={`${id}-chart-desc`}>{`Twelve supplied fictional monthly points. A black line and circles show stock; blue dashes show expected stock. The horizontal black dash-dot line is the 12-month median, ${money(medianCents)}. Upward red triangles mark above range, downward outlined blue triangles mark below range. The inventory line uses a focused scale from ${money(floor)} to ${money(ceiling)}. The lower chart shows ${lowerView === 'movements' ? 'signed stock movements around zero' : 'actual and budget spend from zero'}. Use the month slider to inspect exact values.`}</desc>
        <defs>
          <pattern id={`${id}-use`} width={6} height={6} patternUnits="userSpaceOnUse"><rect width={6} height={6} className={styles.useFill} /><path d="M-1 1 1-1M0 6 6 0M5 7 7 5" className={styles.patternStroke} /></pattern>
          <pattern id={`${id}-writeoff`} width={6} height={6} patternUnits="userSpaceOnUse"><rect width={6} height={6} className={styles.writeOffFill} /><path d="M0 0 6 6M0 6 6 0" className={styles.patternStroke} /></pattern>
        </defs>
        <text className={styles.laneTitle} x={left} y={16}>Stock · USD</text><text className={styles.laneNote} x={width - right} y={16} textAnchor="end">Focused scale</text>
        {[0, 1, 2].map((index) => { const value = floor + (ceiling - floor) * index / 2; return <g key={index}><line className={styles.grid} x1={left} x2={width - right} y1={stockY(value)} y2={stockY(value)} /><text className={styles.axisText} x={left - 10} y={stockY(value) + 4} textAnchor="end">{money(value, true)}</text></g>; })}
        <path className={styles.expectedBand} d={rangePath} /><path className={styles.rangeEdge} d={stockPath('upperCents')} /><path className={styles.rangeEdge} d={stockPath('lowerCents')} /><path className={styles.expectedLine} d={stockPath('expectedCents')} />
        <line className={styles.medianLine} x1={left} x2={width - right} y1={stockY(medianCents)} y2={stockY(medianCents)} /><text className={styles.medianLabel} x={width - right - 4} y={stockY(medianCents) - 8} textAnchor="end">{`12-month median · ${money(medianCents, true)}`}</text>
        <path className={styles.stockLine} d={stockPath('stockCents')} />
        {months.map((point, index) => <g key={point.month}>
          <circle className={styles.stockDot} cx={x(index)} cy={stockY(point.stockCents)} r={3.8}><title>{`${point.label}: stock ${money(point.stockCents)}, ${rangeLabel(point).toLowerCase()}`}</title></circle>
          {point.position === 'above' ? <path className={styles.aboveMarker} d={`M${x(index)},${stockY(point.stockCents) - 16} l6,10 h-12 Z`} /> : point.position === 'below' ? <path className={styles.belowMarker} d={`M${x(index) - 6},${stockY(point.stockCents) + 7} h12 l-6,10 Z`} /> : null}
        </g>)}
        <text className={styles.laneTitle} x={left - 10} y={eventY + 4} textAnchor="end">Events</text>
        {months.map((point, index) => <g key={point.month}>{point.events.map((event, eventIndex) => {
          const size = compact ? 13 : 16;
          const eventX = compact ? x(index) - size / 2 : x(index) - point.events.length * (size + 2) / 2 + eventIndex * (size + 2);
          const eventTop = compact ? eventY - point.events.length * 16 / 2 + eventIndex * 16 : eventY - 10;
          return <g key={event.code}><title>{`${point.label}: ${event.label}, ${money(event.amountCents)}${event.code === 'I' ? ', no stock effect' : ''}`}</title><rect className={cx(styles.eventBox, event.code === 'I' && styles.invoiceBox, event.code === 'W' && styles.writeOffBox)} x={eventX} y={eventTop} width={size} height={compact ? 14 : 20} rx={2} /><text className={styles.eventCode} x={eventX + size / 2} y={eventTop + (compact ? 10 : 14)} textAnchor="middle">{event.code}</text></g>;
        })}</g>)}
        <text className={styles.laneTitle} x={left} y={358}>{lowerView === 'movements' ? 'Monthly movements · USD' : 'Actual vs budget spend · USD'}</text>
        {lowerView === 'movements' ? <>
          {[movementMax, 0, -movementMax].map((value) => <g key={value}><line className={value === 0 ? styles.zeroLine : styles.grid} x1={left} x2={width - right} y1={movementY(value)} y2={movementY(value)} /><text className={styles.axisText} x={left - 10} y={movementY(value) + 4} textAnchor="end">{signedMoney(value, true)}</text></g>)}
          {months.map((point, index) => {
            const values = [point.receiptsCents, point.transferInCents, -point.transferOutCents, -point.consumptionCents, -point.writeOffCents];
            const names = [finished ? 'Production receipts' : 'Receipts', 'Transfers in', 'Transfers out', finished ? 'Dispatch' : 'Use', 'Write-offs'];
            return <g key={point.month}>{values.map((value, barIndex) => {
              if (value === 0) return null;
              return <rect key={barIndex} className={cx(styles.movementBar, barIndex === 0 && styles.receiptBar, (barIndex === 1 || barIndex === 2) && styles.transferBar)} x={x(index) + (barIndex - 2.5) * (barWidth + 1)} y={Math.min(movementZero, movementY(value))} width={barWidth} height={Math.max(1, Math.abs(movementY(value) - movementZero))} fill={barIndex === 3 ? `url(#${id}-use)` : barIndex === 4 ? `url(#${id}-writeoff)` : undefined}><title>{`${point.label}: ${names[barIndex]}, ${signedMoney(value)}`}</title></rect>;
            })}</g>;
          })}
        </> : <>
          <line className={styles.zeroLine} x1={left} x2={width - right} y1={movementBottom} y2={movementBottom} /><text className={styles.axisText} x={left - 10} y={movementTop + 4} textAnchor="end">{money(spendMax, true)}</text><text className={styles.axisText} x={left - 10} y={movementBottom + 4} textAnchor="end">$0</text>
          <text className={styles.spendNote} x={left + 8} y={movementTop + 26}>Spend supplied for Jun–Sep 26</text>
          {months.map((point, index) => { const value = spendForMonth(point.monthName); if (!value || value.actualCents === null) return null; return <g key={point.month}><rect className={styles.actualBar} x={x(index) - barWidth - 2} y={spendY(value.actualCents)} width={barWidth} height={movementBottom - spendY(value.actualCents)} /><rect className={styles.budgetBar} x={x(index) + 2} y={spendY(value.budgetCents)} width={barWidth} height={movementBottom - spendY(value.budgetCents)} /></g>; })}
        </>}
        <line className={styles.cursor} x1={x(selectedIndex)} x2={x(selectedIndex)} y1={stockTop} y2={movementBottom + 6} /><circle className={styles.selectedDot} cx={x(selectedIndex)} cy={stockY(selected.stockCents)} r={5} />
        {months.map((point, index) => compact && index % 3 !== 0 && !point.current ? null : <text key={point.month} className={cx(styles.axisText, point.current && styles.currentMonth)} x={x(index)} y={height - 9} textAnchor="middle">{point.label}</text>)}
      </svg>
    </div>
    <div className={styles.lowerControls}>
      <div className={styles.viewToggle} role="group" aria-label="Lower chart"><button type="button" aria-pressed={lowerView === 'movements'} onClick={() => setLowerView('movements')}>Stock movements</button><button type="button" aria-pressed={lowerView === 'spend'} onClick={() => setLowerView('spend')}>Actual vs budget</button></div>
      <div className={styles.movementLegend}>{lowerView === 'movements' ? <><span><i className={styles.receiptSwatch} />Receipts +</span><span><i className={styles.transferSwatch} />Transfers +/−</span><span><i className={styles.useSwatch} />{finished ? 'Dispatch' : 'Use'} −</span><span><i className={styles.writeOffSwatch} />Write-offs −</span></> : <><span><i className={styles.actualSwatch} />Actual</span><span><i className={styles.budgetSwatch} />Budget</span></>}</div>
    </div>
    <div className={styles.inspector}>
      <strong>{selected.label}</strong><span>Stock <b>{money(selected.stockCents)}</b></span><span>Change <b>{signedMoney(selected.stockCents - selected.openingCents)}</b></span><span>{selected.position === 'within' ? 'Within range' : `${selected.position === 'above' ? 'Above' : 'Below'} range`} <b>{selected.position === 'within' ? '' : money(Math.abs(selected.differenceCents))}</b></span>
      {lowerView === 'spend' ? <span>{selectedSpend ? `Actual ${money(selectedSpend.actualCents ?? 0)} / Budget ${money(selectedSpend.budgetCents)}` : 'No spend supplied for this month'}</span> : null}
      <p>{selectedFollowUp}</p>
    </div>
    <label className={styles.monthSlider} htmlFor={`${id}-month`}><span>Inspect month</span><input id={`${id}-month`} type="range" min={0} max={months.length - 1} step={1} value={selectedIndex} aria-valuetext={`${selected.label}, stock ${money(selected.stockCents)}, ${rangeLabel(selected)}`} onChange={(event) => setSelectedIndex(Number(event.currentTarget.value))} /><span>{selected.label}</span></label>
    <p className={styles.eventNote}><b>G</b> {finished ? 'production receipt' : 'goods received'} · <b>I</b> linked invoice · <b>W</b> write-off. Invoice markers do not change stock.</p>
    <ForecastSimulation category={category} zone={zone} />
    <HistoryTable months={months} spend={spend} finished={finished} />
  </section>;
}
