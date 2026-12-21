import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { Evidence, Icon, LinkButton } from '@/components/ui';
import { getCategories, getCategorySignals, getMaterials } from '@/lib/data';
import type { CategoryKey, CategoryScope, CategorySignals, Material, ScenarioSnapshot, StoryLayout, Zone } from '@/lib/domain';
import { cx, formatQuantity, money, number } from '@/lib/format';
import styles from './CategoryInsights.module.css';

interface CategoryInsightsProps {
  category: CategoryScope;
  zone: Zone;
  snapshot: ScenarioSnapshot;
  layout: StoryLayout;
  opportunitiesHref: string;
  onCategoryChange?: (category: CategoryScope) => void;
}

// Optional source facts remain explicit when the source adapter does not supply them.
type MaterialFacts = Material;

function categoryHref(href: string, category: CategoryKey): string {
  const url = new URL(href, 'http://studio.local');
  url.searchParams.set('category', category);
  url.searchParams.set('action', 'all');
  return `${url.pathname}?${url.searchParams.toString()}${url.hash}`;
}

function Metric({ label, value, detail }: { label: string; value: string; detail?: string | undefined }) {
  return <div><dt>{label}</dt><dd>{value}</dd>{detail ? <p>{detail}</p> : null}</div>;
}

function Axis({ max, format = number }: { max: number; format?: (value: number) => string }) {
  return <div className={styles.axis} aria-hidden="true">{[0, 0.25, 0.5, 0.75, 1].map(ratio => <span key={ratio}>{format(max * ratio)}</span>)}</div>;
}

function MoneyBars({ values, label }: { values: readonly { label: string; valueCents: number; review?: boolean; href?: string }[]; label: string }) {
  const max = Math.max(1, ...values.map(value => value.valueCents));
  return <div className={styles.moneyBars}>
    <div className={styles.axisHeading}>{label} · USD</div>
    <div className={styles.moneyAxis}><Axis max={max} format={value => money(value, true)} /></div>
    {values.map(value => {
      const content = <><span className={styles.barName}>{value.label}</span><span className={styles.barTrack} aria-hidden="true"><span className={cx(styles.moneyBar, value.review && styles.reviewBar)} style={{ width: `${value.valueCents / max * 100}%` }} /></span><strong>{money(value.valueCents, true)}</strong>{value.href ? <Icon name="arrow-right" /> : null}</>;
      return value.href
        ? <Link key={value.label} href={value.href} className={cx(styles.moneyRow, styles.linkedRow)}>{content}</Link>
        : <div key={value.label} className={styles.moneyRow}>{content}</div>;
    })}
  </div>;
}

function Plot({ signals, kind, actualLabel, forecastLabel }: { signals: CategorySignals; kind: 'bar-line' | 'paired' | 'dumbbell'; actualLabel: string; forecastLabel: string }) {
  const max = Math.max(1, ...signals.points.flatMap(point => [point.actual, point.forecast]));
  const top = Math.ceil(max / 10 ** Math.floor(Math.log10(max))) * 10 ** Math.floor(Math.log10(max));
  const width = 600, height = 170, count = signals.points.length;
  const step = width / Math.max(count, 1);
  const x = (index: number) => step * (index + 0.5);
  const y = (value: number) => height - value / top * height;
  const line = (series: 'actual' | 'forecast') => signals.points.map((point, index) => `${x(index)},${y(point[series])}`).join(' ');
  if (!count) return <p className={styles.unavailable}>No demand series is available for this scope. Review the individual material records.</p>;
  return <figure className={styles.signalChart}>
    <div className={styles.plotHeader}><span>{signals.unit}</span><div className={styles.legend}><span><i className={styles.actualKey} />{actualLabel}</span><span><i className={styles.forecastKey} />{forecastLabel}</span></div></div>
    <div className={styles.plotArea}>
      <div className={styles.yAxis} aria-hidden="true">{[1, 0.75, 0.5, 0.25, 0].map(ratio => <span key={ratio}>{number(top * ratio)}</span>)}</div>
      <svg viewBox={`0 0 ${width} ${height + 4}`} preserveAspectRatio="none" role="img" aria-label={`${signals.title}. ${actualLabel} and ${forecastLabel}, in ${signals.unit}. Exact values follow in Chart values.`}>
        {[0, 0.25, 0.5, 0.75, 1].map(ratio => <line key={ratio} x1="0" x2={width} y1={height * ratio} y2={height * ratio} className={styles.gridLine} />)}
        {kind === 'paired' ? signals.points.map((point, index) => <g key={point.label}><rect x={x(index) - step * 0.28} y={y(point.actual)} width={step * 0.23} height={height - y(point.actual)} className={styles.actualBar} /><rect x={x(index) + step * 0.05} y={y(point.forecast)} width={step * 0.23} height={height - y(point.forecast)} className={styles.plannedBar} /></g>) : <>
          {kind === 'bar-line' ? signals.points.map((point, index) => <rect key={point.label} x={x(index) - step * 0.22} y={y(point.actual)} width={step * 0.44} height={height - y(point.actual)} className={styles.actualBar} />) : signals.points.map((point, index) => <line key={point.label} x1={x(index)} x2={x(index)} y1={y(point.actual)} y2={y(point.forecast)} className={styles.actualLine} />)}
          {kind === 'bar-line' ? <polyline points={line('forecast')} className={styles.forecastLine} /> : null}
          {signals.points.map((point, index) => <g key={point.label}>{kind === 'dumbbell' ? <circle cx={x(index)} cy={y(point.actual)} r="5" className={styles.actualDot} /> : null}<rect x={x(index) - 4} y={y(point.forecast) - 4} width="8" height="8" className={styles.forecastDot} /></g>)}
        </>}
      </svg>
    </div>
    <div className={styles.xAxis} style={{ '--points': count } as CSSProperties}>{signals.points.map(point => <span key={point.label}>{point.label}</span>)}</div>
    <figcaption className={styles.chartCaption}>{signals.subtitle}</figcaption>
    <Evidence title="Chart values"><div className="table-scroll"><table><caption>{signals.title} · {signals.unit}</caption><thead><tr><th scope="col">Period / scope</th><th scope="col">{actualLabel}</th><th scope="col">{forecastLabel}</th></tr></thead><tbody>{signals.points.map(point => <tr key={point.label}><th scope="row">{point.label}</th><td className="numeric">{number(point.actual)}</td><td className="numeric">{number(point.forecast)}</td></tr>)}</tbody></table></div></Evidence>
  </figure>;
}

function RawOutlookPlot({ signals }: { signals: CategorySignals }) {
  const outlook = signals.outlook;
  if (!outlook?.length) return <Plot signals={signals} kind="bar-line" actualLabel="Consumption" forecastLabel="Historical plan" />;
  const history = signals.points;
  const count = history.length + outlook.length;
  const max = Math.max(1, ...history.flatMap(point => [point.actual, point.forecast]), ...outlook.map(point => point.forecast));
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const top = Math.ceil(max / magnitude) * magnitude;
  const width = 600, height = 170, step = width / count;
  const x = (index: number) => step * (index + 0.5);
  const y = (value: number) => height - value / top * height;
  const divider = step * history.length;
  const historicalPlan = history.map((point, index) => `${x(index)},${y(point.forecast)}`).join(' ');
  const forwardForecast = outlook.map((point, index) => `${x(history.length + index)},${y(point.forecast)}`).join(' ');
  return <figure className={styles.signalChart}>
    <div className={styles.plotHeader}>
      <span>{signals.unit}</span>
      <div className={styles.legend}>
        <span><i className={styles.actualKey} />Consumption</span>
        <span><i className={styles.forecastKey} />Historical plan</span>
        <span><i className={styles.outlookKey} />Forecast</span>
      </div>
    </div>
    <div className={styles.rawPeriods} style={{ gridTemplateColumns: `${history.length}fr ${outlook.length}fr` }}>
      <span>History · Apr–Sep</span><strong>Forecast starts · Oct–Dec</strong>
    </div>
    <div className={styles.plotArea}>
      <div className={styles.yAxis} aria-hidden="true">{[1, 0.75, 0.5, 0.25, 0].map(ratio => <span key={ratio}>{number(top * ratio)}</span>)}</div>
      <svg viewBox={`0 0 ${width} ${height + 4}`} preserveAspectRatio="none" role="img" aria-label="Raw-material consumption, in tonnes. April to September shows actual consumption and its historical plan. The separate October to December forecast has no actual values. Exact values follow in Chart values.">
        <rect x={divider} y="0" width={width - divider} height={height} className={styles.outlookBackground} />
        {[0, 0.25, 0.5, 0.75, 1].map(ratio => <line key={ratio} x1="0" x2={width} y1={height * ratio} y2={height * ratio} className={styles.gridLine} />)}
        {history.map((point, index) => <rect key={point.label} x={x(index) - step * 0.22} y={y(point.actual)} width={step * 0.44} height={height - y(point.actual)} className={styles.actualBar} />)}
        <polyline points={historicalPlan} className={styles.forecastLine} />
        {history.map((point, index) => <rect key={point.label} x={x(index) - 3} y={y(point.forecast) - 3} width="6" height="6" className={styles.forecastDot} />)}
        <line x1={divider} x2={divider} y1="0" y2={height} className={styles.outlookDivider} />
        <polyline points={forwardForecast} className={styles.outlookLine} />
        {outlook.map((point, index) => <circle key={point.label} cx={x(history.length + index)} cy={y(point.forecast)} r="4" className={styles.outlookDot} />)}
      </svg>
    </div>
    <div className={styles.xAxis} style={{ '--points': count } as CSSProperties}>{[...history, ...outlook].map(point => <span key={point.label}>{point.label}</span>)}</div>
    <figcaption className={styles.chartCaption}>{signals.subtitle}. Future actuals are not yet available.</figcaption>
    <Evidence title="Chart values">
      <div className="table-scroll"><table>
        <caption>Raw-material consumption · {signals.unit}</caption>
        <thead><tr><th scope="col">Month</th><th scope="col">Consumption</th><th scope="col">Historical plan</th><th scope="col">Forecast</th></tr></thead>
        <tbody>
          {history.map(point => <tr key={point.label}><th scope="row">{point.label}</th><td className="numeric">{number(point.actual)}</td><td className="numeric">{number(point.forecast)}</td><td>—</td></tr>)}
          {outlook.map(point => <tr key={point.label}><th scope="row">{point.label}</th><td>Not yet available</td><td>—</td><td className="numeric">{number(point.forecast)}</td></tr>)}
        </tbody>
      </table></div>
      <p>The next 90-day total uses October, November and December forecasts only. The historical plan is a separate comparison.</p>
    </Evidence>
  </figure>;
}

function Story({ title, children, href, action }: { title: string; children: ReactNode; href: string; action: string }) {
  return <div className={styles.story}><h3>{title}</h3>{children}<LinkButton href={href} intent="secondary">{action}<Icon name="arrow-right" /></LinkButton></div>;
}

function Spares({ snapshot, materials, href }: { snapshot: ScenarioSnapshot; materials: readonly MaterialFacts[]; href: string }) {
  const motor = materials.find(material => material.id === 'motor-15kw' || material.id === 'sa-motor-15kw');
  const protectedQuantity = motor?.protectedQuantity;
  const available = motor && protectedQuantity !== undefined ? Math.max(0, motor.stockQuantity - protectedQuantity) : null;
  return <>
    <div className={styles.plot}><MoneyBars values={snapshot.ageBuckets} label="Current stock by age" /><p className={styles.chartCaption}>Age triggers a review. Condition, demand and protected stock decide the next step.</p><Evidence title="Age values and interpretation"><table><caption>Current stock age · USD</caption><thead><tr><th scope="col">Age</th><th scope="col">Book value</th></tr></thead><tbody>{snapshot.ageBuckets.map(bucket => <tr key={bucket.label}><th scope="row">{bucket.label}</th><td className="numeric">{money(bucket.valueCents)}</td></tr>)}</tbody></table><p>Unknown age stays separate. Ageing is not proof of obsolescence or a write-off decision.</p></Evidence></div>
    <div className={styles.narrative}><Story title="Keep the maintenance reserve intact." href={href} action="Review spare-part matches">
      {motor ? <><p className={styles.insight}>{motor.name}: compare the receiving requirement with stock that the source can release.</p><dl className={styles.metrics}><Metric label="On hand" value={`${number(motor.stockQuantity)} motors`} /><Metric label="Protected" value={protectedQuantity === undefined ? 'Needs stock check' : `${number(protectedQuantity)} motors`} /><Metric label="Available" value={available === null ? 'Needs stock check' : `${number(available)} motors`} /></dl><div className={styles.route}><span>{motor.sourcePlant ?? motor.plant}</span><Icon name="arrow-right" /><span>{motor.plant}</span></div><p className={styles.note}>{number(motor.requiredQuantity)} motors required at {motor.plant}. Technical fit and source release remain part of the review.</p></> : <p className={styles.insight}>No spare-part match is available in this scope. Review ageing and source records before selecting stock.</p>}
    </Story></div>
  </>;
}

function RawMaterials({ signals, materials, href }: { signals: CategorySignals; materials: readonly MaterialFacts[]; href: string }) {
  const actual = signals.points.slice(-3).reduce((total, point) => total + point.actual, 0);
  const forecast = signals.outlook?.length ? signals.outlook.reduce((total, point) => total + point.forecast, 0) : null;
  const change = forecast === null ? null : forecast - actual;
  const candidates = materials.filter(material => material.avoidsPurchase).slice(0, 2);
  return <><div className={styles.plot}><RawOutlookPlot signals={signals} /></div><div className={styles.narrative}><Story title="Check the next receipt against expected use." href={href} action="Review raw-material purchases"><p className={styles.insight}>{signals.keyMessage}</p><dl className={styles.metrics}><Metric label="Recent 90-day use" value={`${number(actual)} ${signals.unit}`} detail="Jul–Sep consumption" /><Metric label="Next 90-day forecast" value={forecast === null ? 'Not available' : `${number(forecast)} ${signals.unit}`} detail="Oct–Dec forecast" /><Metric label="Change from recent use" value={change === null ? 'Not available' : `${number(Math.abs(change))} ${signals.unit} ${change < 0 ? 'less' : change > 0 ? 'more' : 'change'}`} /></dl><ul className={styles.materialList}>{candidates.map(material => <li key={material.id}><div><strong>{material.name}</strong><span>{formatQuantity(material.requiredQuantity, material.unit)} required · {material.plant}</span></div><p>{material.procurementException ?? (material.costsCents === null ? 'Transport cost needed before the purchase comparison is complete.' : 'Review this incoming requirement against the available network batch.')}</p></li>)}</ul></Story></div></>;
}

function Packaging({ signals, materials, href }: { signals: CategorySignals; materials: readonly MaterialFacts[]; href: string }) {
  const focus = materials.find(material => material.id === 'amber-bottle') ?? materials[0];
  return <><div className={styles.plot}><Plot signals={signals} kind="paired" actualLabel="Stock available" forecastLabel="Production need" /></div><div className={styles.narrative}><Story title="A match must work on the receiving line." href={href} action="Review packaging matches"><p className={styles.insight}>{signals.keyMessage}</p>{focus ? <><dl className={styles.metrics}><Metric label={`${focus.name} · on hand`} value={formatQuantity(focus.stockQuantity, focus.unit)} /><Metric label="Production requirement" value={formatQuantity(focus.requiredQuantity, focus.unit)} /><Metric label="Proposed allocation" value={formatQuantity(focus.proposedQuantity, focus.unit)} /></dl><div className={styles.compatibility}><strong>Format & line compatibility</strong><p>{focus.formatCompatibility ?? 'Confirm neck finish, dimensions, artwork and receiving-line compatibility before release.'}</p></div></> : <p className={styles.note}>No material specification is available in this scope.</p>}<p className={styles.note}>Bottle, carton and crown quantities stay separate. The chart compares their values in the stated common currency.</p></Story></div></>;
}

function FinishedGoods({ signals, snapshot, materials, href }: { signals: CategorySignals; snapshot: ScenarioSnapshot; materials: readonly MaterialFacts[]; href: string }) {
  const focus = materials.find(material => material.id === 'lager-cases') ?? materials[0];
  const lifeFocus = materials.filter(material => material.remainingLifeDays !== undefined).toSorted((a, b) => (a.remainingLifeDays ?? Infinity) - (b.remainingLifeDays ?? Infinity))[0];
  return <><div className={styles.plot}><Plot signals={signals} kind="dumbbell" actualLabel="Recent sales" forecastLabel="Sales forecast" /></div><div className={styles.narrative}><Story title="Follow demand. Protect the dispatch plan." href={href} action="Review finished-goods options"><p className={styles.insight}>{signals.keyMessage}</p><dl className={styles.metrics}><Metric label="Stock today" value={money(snapshot.openingCents, true)} detail="Current zone inventory book value" /><Metric label={focus ? `${focus.plant} requirement` : 'Receiving demand'} value={focus ? formatQuantity(focus.requiredQuantity, focus.unit) : 'Not established'} /><Metric label="Shortest remaining life" value={lifeFocus?.remainingLifeDays == null ? 'Needs batch check' : `${number(lifeFocus.remainingLifeDays)} days`} detail={lifeFocus?.name} /></dl>{focus ? <><div className={styles.route}><span>{focus.sourcePlant ?? focus.plant}</span><Icon name="arrow-right" /><span>{focus.plant}</span></div><p className={styles.note}>{focus.issue}</p></> : null}<p className={styles.note}>Moving stock between plants does not reduce network stock. Dispatch and remaining life must support the move.</p></Story></div></>;
}

export function CategoryInsights({ category, zone, snapshot, layout, opportunitiesHref, onCategoryChange }: CategoryInsightsProps) {
  const materials = getMaterials(zone).filter(material => category === 'all' || material.category === category);
  const signals = getCategorySignals(category, zone);
  const titles: Record<CategoryScope, string> = { all: 'Where is the stock concentrated?', spares: 'Older stock. A current maintenance need.', raw: 'Consumption sets the pace for purchasing.', packaging: 'Production needs the right format.', finished: 'Sales turn stock into a dispatch decision.' };
  const categoryList = category === 'all' ? getCategories(zone) : [];
  return <section className={cx(styles.section, styles[layout])} aria-label="Category inventory insight">
    <header className={styles.heading}>
      <h2>{titles[category]}</h2>
      <div className={styles.headerControls}>
        <span className={styles.headerZone}>{zone === 'SA' ? 'South Africa' : 'Europe'}</span>
        <label className={styles.categoryFilter}>
          <span>Inventory category</span>
          <select value={category} disabled={!onCategoryChange} onChange={event => onCategoryChange?.(event.currentTarget.value as CategoryScope)}>
            <option value="all">All categories</option>
            <option value="raw">Raw materials</option>
            <option value="packaging">Packaging</option>
            <option value="spares">Spare parts</option>
            <option value="finished">Finished goods</option>
          </select>
        </label>
      </div>
    </header>
    <div className={styles.body}>
      {category === 'all' ? <><div className={styles.plot}><MoneyBars label="Stock held by category" values={categoryList.map(item => ({ label: item.name, valueCents: item.stockCents, href: categoryHref(opportunitiesHref, item.key) }))} /><Evidence title="Category stock values"><table><caption>Current inventory book value · USD</caption><thead><tr><th scope="col">Category</th><th scope="col">Stock held</th></tr></thead><tbody>{categoryList.map(item => <tr key={item.key}><th scope="row">{item.name}</th><td className="numeric">{money(item.stockCents)}</td></tr>)}</tbody></table></Evidence></div><div className={styles.narrative}><Story title="Start with the category, then test the fit." href={opportunitiesHref} action="Explore category opportunities"><p className={styles.insight}>Ageing matters for spares. Consumption guides raw materials. Packaging needs a format match. Finished goods follow demand and remaining life.</p><p className={styles.note}>Stock value shows where capital is held. It does not establish an available quantity or a financial benefit.</p></Story></div></> : category === 'spares' ? <Spares snapshot={snapshot} materials={materials} href={opportunitiesHref} /> : category === 'raw' ? <RawMaterials signals={signals} materials={materials} href={opportunitiesHref} /> : category === 'packaging' ? <Packaging signals={signals} materials={materials} href={opportunitiesHref} /> : <FinishedGoods signals={signals} snapshot={snapshot} materials={materials} href={opportunitiesHref} />}
    </div>
  </section>;
}
