import type { CategoryKey, CategoryScope, Zone } from './domain.ts';
import { getCategories, getCategorySignals, getMaterials } from './data.ts';

export type HistoryEventCode = 'G' | 'I' | 'W';
export interface InventoryHistoryEvent {
  code: HistoryEventCode;
  label: string;
  amountCents: number;
  stockEffectCents: number;
}
export interface InventoryMovements {
  receiptsCents: number;
  transferInCents: number;
  transferOutCents: number;
  consumptionCents: number;
  writeOffCents: number;
}
export interface InventoryHistoryMonth extends InventoryMovements {
  month: string;
  label: string;
  monthName: string;
  current: boolean;
  openingCents: number;
  stockCents: number;
  expectedCents: number;
  lowerCents: number;
  upperCents: number;
  invoiceCents: number;
  events: readonly InventoryHistoryEvent[];
  position: 'above' | 'within' | 'below';
  differenceCents: number;
  cause: string;
}
export interface InventoryHistory {
  sourceId: 'STUDIO-HISTORY-2026-09-24';
  dataClass: 'SYNTHETIC';
  currency: 'USD';
  asOf: '2026-09-24';
  category: CategoryScope;
  zone: Zone;
  months: readonly InventoryHistoryMonth[];
}

// Wholly fictional monthly history, authored for this local studio. These are
// basis-point profiles, not copied chart values, corporate rows or policy limits.
// The final point is anchored to the existing authorized fictional stock fixture.
const monthNames = ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'] as const;
const periods = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'] as const;
const stockProfiles: Readonly<Record<CategoryKey, readonly number[]>> = {
  raw: [9700, 9650, 9600, 9800, 9800, 10100, 9850, 9700, 9500, 9650, 9800, 10000],
  packaging: [9720, 9670, 9620, 9820, 9780, 10120, 9870, 9720, 9520, 9670, 9820, 10000],
  spares: [9710, 9660, 9610, 9810, 9790, 10110, 9860, 9710, 9510, 9660, 9810, 10000],
  finished: [9680, 9630, 9580, 9780, 9770, 10080, 9830, 9680, 9480, 9630, 9780, 10000],
};
const expectedProfile = [9750, 9720, 9700, 9740, 9760, 9780, 9760, 9720, 9710, 9720, 9740, 9760] as const;
const expectedOffsets: Readonly<Record<CategoryKey, number>> = { raw: -10, packaging: 0, spares: 10, finished: -20 };
const saStockOffsets = [10, -10, 0, 10, -10, -10, 0, 10, -10, 0, -10, 0] as const;
const transferProfiles = [100, 0, 150, 0, 120, 180, 0, 140, 180, 100, 0, 200] as const;
// March surplus is followed by April/May write-offs in this authored example.
// Perishable goods have an earlier/larger loss; spares have a smaller May loss.
// Association is demonstrated, not causation. September has no future write-off.
const writeOffProfiles: Readonly<Record<CategoryKey, readonly number[]>> = {
  raw: [0, 0, 20, 0, 0, 0, 85, 45, 40, 0, 0, 0],
  packaging: [0, 0, 15, 0, 0, 0, 25, 45, 25, 0, 0, 0],
  spares: [0, 0, 10, 0, 0, 0, 0, 25, 15, 0, 0, 0],
  finished: [0, 0, 40, 0, 0, 0, 140, 90, 60, 0, 0, 0],
};
const invoiceMonths = new Set([0, 3, 5, 9, 11]);
const basisPoints = (cents: number, rate: number) => Math.round(cents * rate / 10_000);

function classify(stockCents: number, lowerCents: number, upperCents: number): Pick<InventoryHistoryMonth, 'position' | 'differenceCents'> {
  if (stockCents > upperCents) return { position: 'above', differenceCents: stockCents - upperCents };
  if (stockCents < lowerCents) return { position: 'below', differenceCents: stockCents - lowerCents };
  return { position: 'within', differenceCents: 0 };
}

function eventsFor(month: InventoryMovements & { invoiceCents: number }, finished: boolean): readonly InventoryHistoryEvent[] {
  const events: InventoryHistoryEvent[] = [{ code: 'G', label: finished ? 'Production receipt' : 'Goods receipt', amountCents: month.receiptsCents, stockEffectCents: month.receiptsCents }];
  if (month.invoiceCents > 0) events.push({ code: 'I', label: 'Linked invoice', amountCents: month.invoiceCents, stockEffectCents: 0 });
  if (month.writeOffCents > 0) events.push({ code: 'W', label: 'Write-off', amountCents: month.writeOffCents, stockEffectCents: -month.writeOffCents });
  return events;
}

function causeFor(month: Pick<InventoryHistoryMonth, 'position' | 'stockCents' | 'openingCents' | 'writeOffCents'>, finished: boolean): string {
  if (month.position === 'above') return finished ? 'Production ran ahead of dispatch.' : 'Receipts ran ahead of use.';
  if (month.position === 'below') return finished ? 'Dispatch and write-offs brought stock below the range.' : 'Use and write-offs brought stock below the range.';
  if (month.stockCents > month.openingCents) return finished ? 'Production replenished dispatched stock.' : 'Receipts replenished stock used this month.';
  return finished ? 'Dispatch drew down available stock.' : 'Use drew down available stock.';
}

function categoryHistory(key: CategoryKey, zone: Zone): readonly InventoryHistoryMonth[] {
  const category = getCategories(zone).find((item) => item.key === key);
  if (!category) return [];
  const anchor = category.stockCents;
  const annualConsumption = category.consumptionCents * 4;
  const rawSample = key === 'raw' ? getMaterials(zone).filter((item) => item.category === 'raw' && item.unit === 'kg') : [];
  const rawQuantity = rawSample.reduce((total, item) => total + item.stockQuantity, 0);
  const rawBookCentsPerKg = rawQuantity > 0 ? rawSample.reduce((total, item) => total + item.bookValueCents, 0) / rawQuantity : 0;
  const knownRawUse = new Map(key === 'raw' ? getCategorySignals('raw', zone).points.map((point) => [point.label, Math.round(point.actual * 1000 * rawBookCentsPerKg)] as const) : []);
  const earlierRawUse = annualConsumption - [...knownRawUse.values()].reduce((total, value) => total + value, 0);
  let openingCents = basisPoints(anchor, 9750);
  return periods.map((month, index) => {
    const current = index === periods.length - 1;
    const profile = (stockProfiles[key][index] ?? 10000) + (zone === 'SA' ? saStockOffsets[index] ?? 0 : 0);
    const stockCents = current ? anchor : basisPoints(anchor, profile);
    const expectedRate = (expectedProfile[index] ?? 9760) + expectedOffsets[key] + (zone === 'SA' ? 10 : 0);
    const expectedCents = basisPoints(anchor, expectedRate);
    const lowerCents = basisPoints(anchor, expectedRate - 180);
    const upperCents = basisPoints(anchor, expectedRate + 180);
    const writeOffCents = basisPoints(anchor, writeOffProfiles[key][index] ?? 0);
    const delta = stockCents - openingCents;
    // Historical use is consistent with the existing forward 90-day demand.
    // Raw Apr–Sep actuals share the physical category chart's source. Earlier
    // months receive the residual; annual use remains four forward quarters.
    const consumptionCents = key === 'raw'
      ? knownRawUse.get(monthNames[index] ?? '') ?? (Math.floor(earlierRawUse * (index + 1) / 6) - Math.floor(earlierRawUse * index / 6))
      : Math.floor(annualConsumption * (index + 1) / 12) - Math.floor(annualConsumption * index / 12);
    const receiptsCents = delta + consumptionCents + writeOffCents;
    const transferInCents = basisPoints(anchor, transferProfiles[index] ?? 0);
    // These are movements within the selected category and zone: group net zero.
    const transferOutCents = transferInCents;
    const invoiceCents = invoiceMonths.has(index) ? receiptsCents : 0;
    const values = { openingCents, stockCents, expectedCents, lowerCents, upperCents, receiptsCents, transferInCents, transferOutCents, consumptionCents, writeOffCents, invoiceCents };
    const position = classify(stockCents, lowerCents, upperCents);
    const result: InventoryHistoryMonth = {
      ...values, ...position, month, monthName: monthNames[index] ?? '', label: `${monthNames[index] ?? ''} ${index < 3 ? '25' : '26'}`, current,
      cause: causeFor({ ...values, ...position }, key === 'finished'), events: eventsFor(values, key === 'finished'),
    };
    openingCents = stockCents;
    return result;
  });
}

export function getInventoryHistory(category: CategoryScope, zone: Zone): InventoryHistory {
  const keys = getCategories(zone).filter((item) => category === 'all' || item.key === category).map((item) => item.key);
  const series = keys.map((key) => categoryHistory(key, zone));
  const valueKeys = ['openingCents', 'stockCents', 'expectedCents', 'lowerCents', 'upperCents', 'receiptsCents', 'transferInCents', 'transferOutCents', 'consumptionCents', 'writeOffCents', 'invoiceCents'] as const;
  const months = periods.map((month, index): InventoryHistoryMonth => {
    const totals = Object.fromEntries(valueKeys.map((field) => [field, series.reduce((total, items) => total + (items[index]?.[field] ?? 0), 0)])) as Record<typeof valueKeys[number], number>;
    const position = classify(totals.stockCents, totals.lowerCents, totals.upperCents);
    return {
      ...totals, ...position, month, monthName: monthNames[index] ?? '', label: `${monthNames[index] ?? ''} ${index < 3 ? '25' : '26'}`, current: index === periods.length - 1,
      cause: causeFor({ ...totals, ...position }, category === 'finished'), events: eventsFor(totals, category === 'finished'),
    };
  });
  return { sourceId: 'STUDIO-HISTORY-2026-09-24', dataClass: 'SYNTHETIC', currency: 'USD', asOf: '2026-09-24', category, zone, months };
}
