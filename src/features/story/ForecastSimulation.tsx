'use client';

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CategoryScope, Zone } from '@/lib/domain';
import { getInterventionSimulation } from '@/lib/intervention-simulation';
import { cx, money } from '@/lib/format';
import styles from './ForecastSimulation.module.css';

export interface ForecastSimulationProps { category: CategoryScope; zone: Zone; }

function motionSnapshot() { return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
function subscribeMotion(listener: () => void) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

export function ForecastSimulation({ category, zone }: ForecastSimulationProps) {
  return <SimulationPlayer key={`${category}-${zone}`} category={category} zone={zone} />;
}

function SimulationPlayer({ category, zone }: ForecastSimulationProps) {
  const simulation = useMemo(() => getInterventionSimulation(category, zone), [category, zone]);
  const points = simulation.points;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [width, setWidth] = useState(880);
  const reducedMotion = useSyncExternalStore(subscribeMotion, motionSnapshot, () => false);
  const chartRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const lastIndex = Math.max(0, points.length - 1);
  const running = playing && !reducedMotion && step < lastIndex;

  useEffect(() => {
    const element = chartRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setWidth(Math.max(300, Math.round(entry.contentRect.width))); });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // User-started, bounded playback. Every frame is a supplied exact point;
  // money is never interpolated. Pause, reset and unmount cancel the timer.
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setStep((value) => Math.min(lastIndex, value + 1)), 12_000 / Math.max(1, lastIndex));
    return () => window.clearTimeout(timer);
  }, [running, step, lastIndex]);

  const selected = points[step];
  const last = points.at(-1);
  if (!selected || !last) return null;
  const selectedLabel = selected.day === 0 ? 'Sep 26 anchor' : selected.label;
  const visible = points.slice(0, step + 1);
  const reachedEvents = simulation.events.filter((event) => event.day <= selected.day);
  const currentEvent = reachedEvents.at(-1);
  const decisionEvents = simulation.events.filter((event) => event.kind !== 'opening' && event.kind !== 'receipt');
  const finished = step === lastIndex;
  const lowerBound = Math.min(...points.flatMap((point) => [point.noActionCents, point.withActionCents, point.lowerCents, point.medianCents]));
  const upperBound = Math.max(...points.flatMap((point) => [point.noActionCents, point.withActionCents, point.upperCents, point.medianCents]));
  const span = Math.max(1, upperBound - lowerBound);
  const floor = Math.max(0, lowerBound - span * 0.1);
  const ceiling = upperBound + span * 0.1;
  const left = width < 560 ? 58 : 74;
  const right = 18;
  const top = 34;
  const bottom = 307;
  const height = 380;
  const x = (day: number) => left + day / Math.max(1, last.day) * (width - left - right);
  const y = (value: number) => bottom - (value - floor) / (ceiling - floor) * (bottom - top);
  const line = (items: typeof points, key: 'noActionCents' | 'withActionCents' | 'lowerCents' | 'upperCents' | 'medianCents') => items.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(point.day).toFixed(1)},${y(point[key]).toFixed(1)}`).join(' ');
  const band = `${line(points, 'upperCents')} ${[...points].reverse().map((point) => `L${x(point.day).toFixed(1)},${y(point.lowerCents).toFixed(1)}`).join(' ')} Z`;
  const seek = (next: number) => { setPlaying(false); setStep(Math.max(0, Math.min(lastIndex, next))); };
  const seekDay = (day: number) => { const index = points.findIndex((point) => point.day >= day); seek(index < 0 ? lastIndex : index); };
  const nextEvent = () => { const event = simulation.events.find((item) => item.day > selected.day); seekDay(event?.day ?? last.day); };
  const togglePlay = () => {
    if (reducedMotion) { if (finished) seek(0); else nextEvent(); return; }
    if (running) { setPlaying(false); return; }
    if (finished) setStep(0);
    setPlaying(true);
  };

  return <section id="forecast-simulation" className={styles.simulation} aria-labelledby={`${id}-heading`}>
    <div className={styles.heading}>
      <div><h3 id={`${id}-heading`}>What happens after September?</h3><p>Local what-if simulation · sample human review · no system action</p></div>
      <div className={styles.playControls}>
        <button className={styles.playButton} type="button" onClick={togglePlay} aria-pressed={running}>{reducedMotion ? finished ? 'Start again' : 'Next event' : running ? 'Pause' : finished ? 'Play again' : 'Play forecast'}</button>
        {!reducedMotion ? <button type="button" onClick={nextEvent} disabled={finished}>Next event</button> : null}
        <button type="button" onClick={() => seek(0)}>Reset</button>
      </div>
    </div>
    <div className={styles.legend}><span><i className={styles.simulatedKey} />Simulated stock</span><span><i className={styles.noActionKey} />No-action projection</span><span><i className={styles.rangeKey} />Expected range</span><span><i className={styles.medianKey} />History median</span></div>
    <div ref={chartRef}>
      <svg className={styles.chart} viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
        <title id={`${id}-title`}>{'October to December inventory what-if playback'}</title>
        <desc id={`${id}-desc`}>{`The entire dashed line shows stock without a plan change. The black-outlined gold line reveals supplied simulated stock points after September. The expected band and historical median remain visible. This is a local hypothetical sequence, including sample human review. Final simulated stock is ${money(simulation.withActionClosingCents)} compared with ${money(simulation.noActionClosingCents)} without action. Use Play, Pause, Reset, event buttons or the forecast-day slider.`}</desc>
        <text className={styles.axisTitle} x={left} y={16}>Stock · USD book value</text><text className={styles.axisNote} x={width - right} y={16} textAnchor="end">{width < 560 ? 'Simulation' : 'Post-September simulation · focused scale'}</text>
        {[0, 1, 2, 3].map((index) => { const value = floor + (ceiling - floor) * index / 3; return <g key={index}><line className={styles.grid} x1={left} x2={width - right} y1={y(value)} y2={y(value)} /><text className={styles.axisText} x={left - 10} y={y(value) + 4} textAnchor="end">{money(value, true)}</text></g>; })}
        <path className={styles.rangeBand} d={band} /><path className={styles.rangeEdge} d={line(points, 'upperCents')} /><path className={styles.rangeEdge} d={line(points, 'lowerCents')} />
        <path className={styles.medianLine} d={line(points, 'medianCents')} />
        <path className={styles.noActionLine} d={line(points, 'noActionCents')} />
        <path className={styles.simulatedOutline} d={line(visible, 'withActionCents')} /><path className={styles.simulatedLine} d={line(visible, 'withActionCents')} />
        <line className={styles.cursor} x1={x(selected.day)} x2={x(selected.day)} y1={top} y2={342} /><circle className={styles.currentPoint} cx={x(selected.day)} cy={y(selected.withActionCents)} r={5.5} />
        <text className={styles.axisText} x={left - 10} y={340} textAnchor="end">Events</text><line className={styles.eventTrack} x1={left} x2={width - right} y1={336} y2={336} />
        {decisionEvents.map((event, index) => { const markerY = width < 900 ? 331 + index % 2 * 18 : 336; return <g key={`${event.day}-${event.kind}`}><title>{`${event.title}, day ${event.day}. ${event.detail}`}</title><circle className={cx(styles.eventDot, event.day <= selected.day && styles.eventReached)} cx={x(event.day)} cy={markerY} r={8} /><text className={styles.eventNumber} x={x(event.day)} y={markerY + 3.5} textAnchor="middle">{index + 1}</text></g>; })}
        {[{ day: 0, label: 'Sep 26 anchor' }, { day: 30, label: 'Oct 26' }, { day: 60, label: 'Nov 26' }, { day: 90, label: 'Dec 26' }].map((tick) => <text key={tick.day} className={styles.axisText} x={x(tick.day)} y={height - 9} textAnchor={tick.day === 0 ? 'start' : tick.day === 90 ? 'end' : 'middle'}>{tick.label}</text>)}
      </svg>
    </div>
    <label className={styles.slider} htmlFor={`${id}-step`}><span>Forecast day</span><input id={`${id}-step`} type="range" min={0} max={lastIndex} step={1} value={step} aria-valuetext={`${selectedLabel}. Simulated stock ${money(selected.withActionCents)}. No action ${money(selected.noActionCents)}.`} onChange={(event) => seek(Number(event.currentTarget.value))} /><span>{selectedLabel}</span></label>
    {reducedMotion ? <p className={styles.motionNote}>Reduced motion: use Next event or the slider to advance.</p> : null}
    <ol className={styles.eventStrip} aria-label="Simulated decision sequence">{decisionEvents.map((event, index) => <li key={`${event.day}-${event.kind}`} data-reached={event.day <= selected.day}><button type="button" onClick={() => seekDay(event.day)} aria-current={currentEvent === event ? 'step' : undefined}><span>{index + 1}</span><strong>{event.title}</strong><small>Day {event.day}</small></button></li>)}</ol>
    <div className={styles.eventDetail} role="status" aria-live="polite" aria-atomic="true"><strong>{finished ? simulation.canReturnToRange ? 'Simulated stock returns to the expected range.' : 'This scope still needs further changes.' : currentEvent?.title ?? 'Start the forecast to follow the decision.'}</strong><p>{finished ? 'Ongoing use and fewer future receipts change the stock path. No current stock is removed by an approval.' : currentEvent?.detail ?? 'The full dashed projection stays visible. Gold follows the simulated sequence.'}</p></div>
    <dl className={styles.comparison}>
      <div><dt>{finished ? 'December · no action' : `${selectedLabel} · no action`}</dt><dd>{money(selected.noActionCents)}</dd></div>
      <div><dt>{finished ? 'December · simulated stock' : `${selectedLabel} · simulated stock`}</dt><dd>{money(selected.withActionCents)}</dd></div>
      <div><dt>Stock difference</dt><dd>{money(selected.noActionCents - selected.withActionCents)}</dd></div>
    </dl>
    <details className={styles.evidence}><summary>Simulation assumptions and exact points</summary><p>{simulation.scopeNote}</p><p>Prevented future receipts: {money(simulation.preventedReceiptsCents)}. Ongoing use: {money(simulation.consumptionCents)}. These are hypothetical stock movements, not recognized financial benefits. Event timing and amounts come from the local simulation fixture.</p><div className={styles.tableScroll} role="region" aria-label="Exact simulated forecast values" tabIndex={0}><table><caption>Hypothetical post-September stock · USD</caption><thead><tr><th scope="col">Point</th><th scope="col">No action</th><th scope="col">Simulated stock</th><th scope="col">Range lower</th><th scope="col">Range upper</th><th scope="col">History median</th></tr></thead><tbody>{points.map((point) => <tr key={point.day}><th scope="row">{point.label}</th><td>{money(point.noActionCents)}</td><td>{money(point.withActionCents)}</td><td>{money(point.lowerCents)}</td><td>{money(point.upperCents)}</td><td>{money(point.medianCents)}</td></tr>)}</tbody></table></div></details>
  </section>;
}
