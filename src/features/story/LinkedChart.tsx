'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { CategoryScope, Scenario, ScenarioSnapshot, SpendPoint, TrendPoint } from '@/lib/domain';
import { cx, money } from '@/lib/format';
import styles from './LinkedChart.module.css';

interface LinkedChartProps {
  snapshot: ScenarioSnapshot;
  scenario: Scenario;
  spend?: readonly SpendPoint[];
  category?: CategoryScope;
}

const emptySpend: readonly SpendPoint[] = [];
type PlotPoint = { day: number; value: number };

function shortDay(day: number): string {
  return day === 0 ? 'Today' : day < 0 ? `${day}d` : `+${day}d`;
}

function stockValue(point: TrendPoint, scenario: Scenario): number | null {
  return point.historicalCents ?? (scenario === 'action' ? point.proposedCents : point.baselineCents);
}

export function balanceEvent(points: readonly TrendPoint[], index: number, category: CategoryScope = 'all'): { label: string; kind: 'receipt' | 'consumption' | 'opening' | 'today' | 'unchanged'; delta: number } {
  const point = points[index];
  const previous = points[index - 1];
  if (!point || !previous) return { label: 'Opening point', kind: 'opening', delta: 0 };
  if (point.day === 0) return { label: 'Today', kind: 'today', delta: 0 };
  const value = point.historicalCents ?? point.baselineCents;
  const before = previous.historicalCents ?? previous.baselineCents;
  const delta = value === null || before === null ? 0 : value - before;
  if (delta === 0) return { label: 'No recorded change', kind: 'unchanged', delta: 0 };
  if (category === 'finished') {
    return delta > 0
      ? { label: point.day > 0 ? 'Planned production receipt' : 'Production receipt', kind: 'receipt', delta }
      : { label: point.day > 0 ? 'Planned dispatch' : 'Dispatch interval', kind: 'consumption', delta };
  }
  return delta > 0
    ? { label: point.day > 0 ? 'Planned receipt step' : 'Receipt step', kind: 'receipt', delta }
    : { label: point.day > 0 ? 'Planned consumption' : 'Consumption interval', kind: 'consumption', delta };
}

export function LinkedChart({ snapshot, scenario, spend = emptySpend, category = 'all' }: LinkedChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  const [selectedDay, setSelectedDay] = useState(0);
  const id = useId();
  const points = snapshot.series;

  useEffect(() => {
    const element = containerRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(300, Math.round(entry.contentRect.width)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (points.length === 0) {
    return <div ref={containerRef} className={styles.empty}><h3>No trend in this scope</h3><p>Choose another category to compare stock and purchases.</p></div>;
  }

  const firstDay = Math.min(0, ...points.map((point) => point.day));
  const lastDay = Math.max(1, ...points.map((point) => point.day));
  const compact = width < 520;
  const left = compact ? 54 : 64;
  const right = 16;
  const height = 318;
  const plotWidth = width - left - right;
  const stockTop = 30;
  const stockBottom = 145;
  const spendTop = 185;
  const spendBottom = 242;
  const receiptY = 269;
  const consumptionY = 287;
  const x = (day: number) => left + (day - firstDay) / (lastDay - firstDay) * plotWidth;
  const stockValues = points.flatMap((point) => [point.historicalCents, point.baselineCents, point.proposedCents]).filter((value): value is number => value !== null);
  const historicalValues = points.map((point) => point.historicalCents).filter((value): value is number => value !== null);
  const historicalMin = Math.min(...historicalValues, snapshot.openingCents);
  const historicalPeak = Math.max(...historicalValues, snapshot.openingCents);
  // A stable comparison window for the specified normal / doubled-inbound scenarios.
  // This is an axis extent, never an eligibility or stock-policy calculation.
  const normalReceipts = scenario === 'normal' ? snapshot.receiptsCents : snapshot.receiptsCents / 2;
  const step = Math.max(1, 10 ** Math.floor(Math.log10(Math.max(1, snapshot.openingCents))) / 20);
  const lower = Math.max(0, Math.floor(Math.min(snapshot.openingCents - normalReceipts, ...stockValues) / step) * step);
  const upper = Math.max(lower + 1, Math.ceil(Math.max(snapshot.openingCents + normalReceipts * 2, ...stockValues) * 1.03 / step) * step);
  const stockY = (value: number) => stockBottom - (value - lower) / (upper - lower) * (stockBottom - stockTop);
  const spendingValues = spend.flatMap((point) => [point.actualCents, point.projectedCents, point.budgetCents]).filter((value): value is number => value !== null);
  const spendMax = Math.max(1, ...spendingValues) * 1.12;
  const spendY = (value: number) => spendBottom - value / spendMax * (spendBottom - spendTop);
  const line = (series: readonly PlotPoint[], scale: (value: number) => number) => series.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(point.day).toFixed(1)},${scale(point.value).toFixed(1)}`).join(' ');
  const history = points.flatMap((point) => point.historicalCents === null ? [] : [{ day: point.day, value: point.historicalCents }]);
  const baseline = points.flatMap((point) => point.day < 0 || point.baselineCents === null ? [] : [{ day: point.day, value: point.baselineCents }]);
  const actions = points.flatMap((point) => point.day < 0 || point.proposedCents === null ? [] : [{ day: point.day, value: point.proposedCents }]);
  const actualSpend = spend.flatMap((point) => point.actualCents === null ? [] : [{ day: point.day, value: point.actualCents }]);
  const budget = spend.map((point) => ({ day: point.day, value: point.budgetCents }));
  const forecastSpend = spend.flatMap((point) => point.projectedCents === null ? [] : [{ day: point.day, value: point.projectedCents }]);
  const lastActualSpend = actualSpend.at(-1);
  if (lastActualSpend && forecastSpend[0] && lastActualSpend.day < forecastSpend[0].day) forecastSpend.unshift(lastActualSpend);
  const selectedIndex = points.reduce((best, point, index) => Math.abs(point.day - selectedDay) < Math.abs((points[best]?.day ?? 0) - selectedDay) ? index : best, 0);
  const selected = points[selectedIndex] ?? points[0];
  if (!selected) return null;
  const selectedStock = stockValue(selected, scenario);
  const selectedSpend = spend.reduce<SpendPoint | undefined>((best, point) => !best || Math.abs(point.day - selected.day) < Math.abs(best.day - selected.day) ? point : best, undefined);
  const selectedEvent = balanceEvent(points, selectedIndex, category);
  const selectedSpendValue = selectedSpend?.actualCents ?? selectedSpend?.projectedCents ?? null;
  const tickDays = compact ? [firstDay, 0, lastDay] : [firstDay, Math.round(firstDay / 2), 0, Math.round(lastDay / 2), lastDay];
  const futureColor = scenario === 'action' ? styles.actionForecast : styles.riskForecast;
  const selectionText = `${shortDay(selected.day)}. Stock ${selectedStock === null ? 'unavailable' : money(selectedStock)}. ${selectedEvent.label}.`;

  return (
    <div ref={containerRef} className={styles.linkedChart}>
      <svg
        className={styles.chart}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-labelledby={`${id}-title ${id}-desc`}
        onPointerMove={(event) => {
          if (event.pointerType === 'touch' && event.buttons === 0) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const pointerX = (event.clientX - bounds.left) * width / bounds.width;
          const day = firstDay + (pointerX - left) / plotWidth * (lastDay - firstDay);
          const nearest = points.reduce((best, point) => Math.abs(point.day - day) < Math.abs(best.day - day) ? point : best, selected);
          setSelectedDay(nearest.day);
        }}
      >
        <title id={`${id}-title`}>{`Linked inventory, spend and stock movements for ${category === 'all' ? 'all categories' : category}`}</title>
        <desc id={`${id}-desc`}>Inventory uses a focused value scale. The shaded guide is the supplied historical range, not a policy limit. Solid black is history, dashed red is no action, solid blue is the stock scenario with actions. Spend uses a separate zero-based scale: actual is black, budget is outlined gold, future spend is dashed. Use the timeline slider to inspect an exact stock point and the nearest supplied spend period. Complete values are below.</desc>
        <defs><clipPath id={`${id}-stock`}><rect x={left - 3} y={stockTop - 3} width={plotWidth + 6} height={stockBottom - stockTop + 6} /></clipPath></defs>
        <text className={styles.laneTitle} x={left} y={15}>Inventory value</text>
        <text className={styles.laneNote} x={width - right} y={15} textAnchor="end">USD · focused scale</text>
        <rect className={styles.pressureZone} x={left} y={stockTop} width={plotWidth} height={Math.max(0, stockY(historicalPeak) - stockTop)} />
        <rect className={styles.referenceBand} x={left} y={stockY(historicalPeak)} width={plotWidth} height={Math.max(1, stockY(historicalMin) - stockY(historicalPeak))} />
        {[0, 1, 2, 3].map((index) => {
          const value = lower + (upper - lower) * index / 3;
          return <g key={index}><line className={styles.gridLine} x1={left} x2={width - right} y1={stockY(value)} y2={stockY(value)} /><text className={styles.axisText} x={left - 8} y={stockY(value) + 4} textAnchor="end">{money(value, true)}</text></g>;
        })}
        <line className={styles.guideLine} x1={left} x2={width - right} y1={stockY(historicalPeak)} y2={stockY(historicalPeak)} />
        <text className={styles.zoneLabel} x={left + 8} y={stockTop + 13}>Above past range</text>
        <text className={styles.guideLabel} x={left + 8} y={Math.min(stockBottom - 3, stockY(historicalPeak) + 12)}>Past range · guide</text>
        <g clipPath={`url(#${id}-stock)`}>
          <path className={styles.historyLine} d={line(history, stockY)} />
          <path className={styles.baselineLine} d={line(baseline, stockY)} />
          {scenario === 'action' ? <path className={styles.actionLine} d={line(actions, stockY)} /> : null}
        </g>
        <line className={styles.todayLine} x1={x(0)} x2={x(0)} y1={stockTop} y2={consumptionY + 5} />
        <text className={styles.laneTitle} x={left} y={174}>Spend per period</text>
        {spend.length > 0 ? <>
          <text className={styles.laneNote} x={width - right} y={174} textAnchor="end">Actual / Budget / Forecast</text>
          <line className={styles.gridLine} x1={left} x2={width - right} y1={spendBottom} y2={spendBottom} />
          <text className={styles.axisText} x={left - 8} y={spendTop + 4} textAnchor="end">{money(spendMax, true)}</text>
          <text className={styles.axisText} x={left - 8} y={spendBottom + 4} textAnchor="end">$0</text>
          <path className={styles.budgetOutline} d={line(budget, spendY)} /><path className={styles.budgetLine} d={line(budget, spendY)} />
          <path className={styles.historyLine} d={line(actualSpend, spendY)} />
          <path className={cx(styles.spendForecast, futureColor)} d={line(forecastSpend, spendY)} />
        </> : <text className={styles.axisText} x={left} y={211}>No spend series supplied for this view.</text>}
        <text className={styles.eventLabel} x={left - 8} y={receiptY + 4} textAnchor="end">In +</text>
        <text className={styles.eventLabel} x={left - 8} y={consumptionY + 4} textAnchor="end">Out −</text>
        <line className={styles.eventTrack} x1={left} x2={width - right} y1={receiptY} y2={receiptY} />
        <line className={styles.eventTrack} x1={left} x2={width - right} y1={consumptionY} y2={consumptionY} />
        {points.map((point, index) => {
          const movement = balanceEvent(points, index, category);
          if (movement.kind === 'receipt') return <rect key={point.day} className={styles.receiptEvent} x={x(point.day) - 4} y={receiptY - 4} width={8} height={8} rx={1}><title>{`${shortDay(point.day)}: ${movement.label}`}</title></rect>;
          if (movement.kind === 'consumption') return <circle key={point.day} className={styles.consumptionEvent} cx={x(point.day)} cy={consumptionY} r={2.5}><title>{`${shortDay(point.day)}: ${movement.label}`}</title></circle>;
          return null;
        })}
        <line className={styles.cursor} x1={x(selected.day)} x2={x(selected.day)} y1={stockTop} y2={consumptionY + 6} />
        {selectedStock !== null ? <circle className={styles.selectedDot} cx={x(selected.day)} cy={stockY(selectedStock)} r={4.5} /> : null}
        {tickDays.map((day) => <text key={day} className={cx(styles.axisText, day === 0 && styles.todayText)} x={x(day)} y={height - 5} textAnchor="middle">{shortDay(day)}</text>)}
      </svg>
      <div className={styles.legend} aria-label="Chart keys">
        <span><i className={styles.historyKey} />History / actual</span><span><i className={styles.baselineKey} />No action</span>{scenario === 'action' ? <span><i className={styles.actionKey} />With actions</span> : null}<span><i className={styles.budgetKey} />Budget</span><span><i className={styles.forecastKey} />Spend forecast</span>
      </div>
      <div className={styles.inspector} aria-label="Selected point">
        <strong>{shortDay(selected.day)}</strong>
        <span>Stock <b>{selectedStock === null ? 'Unavailable' : money(selectedStock)}</b></span>
        {selectedSpend ? <><span>{selectedSpend.projectedCents !== null && selectedSpend.actualCents === null ? 'Forecast' : 'Actual'} <b>{selectedSpendValue === null ? 'Unavailable' : money(selectedSpendValue)}</b></span><span>Budget <b>{money(selectedSpend.budgetCents)}</b></span><span className={styles.period}>{selectedSpend.period}</span></> : null}
      </div>
      <label className={styles.timelineControl} htmlFor={`${id}-timeline`}><span>Inspect timeline</span><input id={`${id}-timeline`} type="range" min={0} max={Math.max(0, points.length - 1)} step={1} value={selectedIndex} aria-valuetext={selectionText} onChange={(event) => { const point = points[Number(event.currentTarget.value)]; if (point) setSelectedDay(point.day); }} /><span>{selectedEvent.label}</span></label>
    </div>
  );
}
