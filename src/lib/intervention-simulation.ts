import type { CategoryScope, Zone } from './domain.ts';
import { getCategories } from './data.ts';
import { getInventoryHistory } from './inventory-history.ts';

export interface InterventionPoint {
  day: number; label: string; noActionCents: number; withActionCents: number;
  lowerCents: number; upperCents: number; medianCents: number;
}
export interface InterventionEvent { day: number; kind: string; title: string; detail: string; }
export interface InterventionReceipt {
  day: number; scheduledCents: number; preventedCents: number;
  receivedCents: number; decisionDay: number | null;
}
export interface InterventionUse { day: number; periodCents: number; cumulativeCents: number; }
export interface InterventionSimulation {
  points: readonly InterventionPoint[];
  events: readonly InterventionEvent[];
  openingCents: number;
  noActionClosingCents: number;
  withActionClosingCents: number;
  preventedReceiptsCents: number;
  consumptionCents: number;
  canReturnToRange: boolean;
  scopeNote: string;
  targetCents: number;
  targetReached: boolean;
  receiptLedger: readonly InterventionReceipt[];
  consumptionLedger: readonly InterventionUse[];
}

function cents(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('Expected nonnegative safe integer USD cents.');
  return value;
}
const total = (values: readonly number[]) => values.reduce((sum, value) => cents(sum + cents(value)), 0);
const share = (amount: number, numerator: number, denominator: number) =>
  Number(BigInt(cents(amount)) * BigInt(numerator) / BigInt(denominator));

/**
 * Additional fictional incoming-supply illustration. It does not execute case
 * actions, mutate history, or represent financial savings. The first receipt is
 * retained. Later prevention changes stock only on the scheduled receipt date.
 */
export function getInterventionSimulation(category: CategoryScope, zone: Zone): InterventionSimulation {
  const history = getInventoryHistory(category, zone);
  const latest = history.months.at(-1);
  if (!latest || history.months.length === 0) throw new Error('A stock history is required for the intervention.');
  const ordered = history.months.slice(-12).map((month) => cents(month.stockCents)).sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  const medianCents = ordered.length % 2 === 0
    ? Math.floor(((ordered[middle - 1] ?? 0) + (ordered[middle] ?? 0)) / 2)
    : ordered[middle] ?? 0;
  const openingCents = cents(latest.stockCents);
  const lowerCents = cents(latest.lowerCents), upperCents = cents(latest.upperCents);
  if (lowerCents > upperCents) throw new Error('The reference range is invalid.');
  const targetCents = Math.min(upperCents, Math.max(lowerCents, medianCents));
  const selected = getCategories(zone).filter((item) => category === 'all' || item.key === category);
  const scheduledCents = total(selected.map((item) => item.riskReceiptsCents));
  const consumptionCents = total(selected.map((item) => item.consumptionCents));
  const tranches = [1, 2, 3].map((part) => share(scheduledCents, part, 3) - share(scheduledCents, part - 1, 3));
  const first = tranches[0] ?? 0, second = tranches[1] ?? 0, third = tranches[2] ?? 0;
  const noActionClosingCents = cents(openingCents + scheduledCents - consumptionCents);
  const remaining = second + third;
  const preventedReceiptsCents = Math.min(remaining, Math.max(0, noActionClosingCents - targetCents));
  const secondPrevention = remaining === 0 ? 0 : share(preventedReceiptsCents, second, remaining);
  const thirdPrevention = preventedReceiptsCents - secondPrevention;
  const receiptLedger: InterventionReceipt[] = [
    { day: 10, scheduledCents: first, preventedCents: 0, receivedCents: first, decisionDay: null },
    { day: 40, scheduledCents: second, preventedCents: secondPrevention, receivedCents: second - secondPrevention, decisionDay: 25 },
    { day: 70, scheduledCents: third, preventedCents: thirdPrevention, receivedCents: third - thirdPrevention, decisionDay: 55 },
  ];
  const consumptionLedger: InterventionUse[] = [];
  const points: InterventionPoint[] = [];
  for (let day = 0; day <= 90; day += 1) {
    const cumulativeCents = share(consumptionCents, day, 90);
    consumptionLedger.push({ day, cumulativeCents, periodCents: cumulativeCents - share(consumptionCents, Math.max(0, day - 1), 90) });
    const due = receiptLedger.filter((receipt) => receipt.day <= day);
    points.push({
      day, label: day === 0 ? 'September close' : `Day ${day}`,
      noActionCents: cents(openingCents + total(due.map((receipt) => receipt.scheduledCents)) - cumulativeCents),
      withActionCents: cents(openingCents + total(due.map((receipt) => receipt.receivedCents)) - cumulativeCents),
      lowerCents, upperCents, medianCents,
    });
  }
  const withActionClosingCents = cents(noActionClosingCents - preventedReceiptsCents);
  const canReturnToRange = withActionClosingCents >= lowerCents && withActionClosingCents <= upperCents;
  const finished = category === 'finished', mixed = category === 'all';
  const supply = finished ? 'production' : mixed ? 'incoming supply' : 'external supply';
  const events: InterventionEvent[] = [
    { day: 0, kind: 'opening', title: 'Start from September stock', detail: 'Both paths use the same observed closing balance. Earlier history remains unchanged.' },
    { day: 10, kind: 'detection', title: 'Forecast pressure detected', detail: openingCents > upperCents ? `Stock is already above the reference range. The first scheduled ${supply} receipt adds further pressure and remains in both paths.` : `The first scheduled ${supply} receipt remains in both paths. Compare the resulting forecast with the historical reference range.` },
    { day: 12, kind: 'proposal', title: 'Agent proposes a plan', detail: `An illustrative proposal reduces only the two unreceived ${supply} tranches, with the observed 12-month median clamped to the reference range as its target.` },
    { day: 18, kind: 'review', title: 'Sample human review', detail: 'Illustrative reviewers check need, constraints and the proposed quantities. This schematic step is not a real approval.' },
    { day: 25, kind: finished ? 'production-adjustment' : mixed ? 'incoming-adjustment' : 'request-block', title: finished ? 'Adjust the production plan' : mixed ? 'Adjust the incoming plan' : 'Block the planned request', detail: `The sample decision prevents part of the day-40 ${supply} receipt. No stock is removed on this decision date.` },
    { day: 40, kind: 'receipt', title: 'Second receipt is reduced', detail: 'Only the remaining scheduled quantity arrives. The first receipt is not reversed; ongoing use draws stock down.' },
    { day: 55, kind: finished ? 'production-adjustment' : mixed ? 'incoming-adjustment' : 'order-reduction', title: finished ? 'Reduce the next production run' : mixed ? 'Reduce remaining incoming supply' : 'Reduce the open purchase order', detail: `The sample decision prevents the remaining planned reduction from the day-70 ${supply} receipt; it does not undo received stock.` },
    { day: 70, kind: 'receipt', title: 'Third receipt is reduced', detail: 'The remaining planned receipt arrives. Internal transfers have no net effect on the network balance.' },
    { day: 90, kind: 'outcome', title: canReturnToRange ? 'Stock returns to the reference range' : 'Further review is needed', detail: canReturnToRange ? 'Lower future receipts and unchanged use produce this projected balance. No financial saving or Finance recognition is claimed.' : 'The available unreceived supply cannot bring stock into the reference range. The illustration does not force a target or remove existing stock.' },
  ];
  const result: InterventionSimulation = {
    points, events, openingCents, noActionClosingCents, withActionClosingCents,
    preventedReceiptsCents, consumptionCents, canReturnToRange, targetCents,
    targetReached: withActionClosingCents === targetCents, receiptLedger, consumptionLedger,
    scopeNote: 'Illustrative incoming-supply schedule, separate from material-case totals. Sample reviews are not real approvals. Reduced receipts change projected stock, not recognized savings; internal transfers remain net zero.',
  };
  if (category !== 'all') return result;
  // Allocate cents at category grain, then aggregate. Allocating a second time
  // at portfolio grain would create one/two-cent drift on intermediate days.
  const children = getCategories(zone).map((item) => getInterventionSimulation(item.key, zone));
  const aggregatedClosing = total(children.map((item) => item.withActionClosingCents));
  return {
    ...result,
    openingCents: total(children.map((item) => item.openingCents)),
    noActionClosingCents: total(children.map((item) => item.noActionClosingCents)),
    withActionClosingCents: aggregatedClosing,
    preventedReceiptsCents: total(children.map((item) => item.preventedReceiptsCents)),
    consumptionCents: total(children.map((item) => item.consumptionCents)),
    canReturnToRange: aggregatedClosing >= lowerCents && aggregatedClosing <= upperCents,
    targetReached: aggregatedClosing === targetCents,
    points: result.points.map((point, index) => ({
      ...point,
      noActionCents: total(children.map((item) => item.points[index]?.noActionCents ?? 0)),
      withActionCents: total(children.map((item) => item.points[index]?.withActionCents ?? 0)),
    })),
    receiptLedger: result.receiptLedger.map((receipt, index) => ({
      ...receipt,
      scheduledCents: total(children.map((item) => item.receiptLedger[index]?.scheduledCents ?? 0)),
      preventedCents: total(children.map((item) => item.receiptLedger[index]?.preventedCents ?? 0)),
      receivedCents: total(children.map((item) => item.receiptLedger[index]?.receivedCents ?? 0)),
    })),
    consumptionLedger: result.consumptionLedger.map((use, index) => ({
      ...use,
      periodCents: total(children.map((item) => item.consumptionLedger[index]?.periodCents ?? 0)),
      cumulativeCents: total(children.map((item) => item.consumptionLedger[index]?.cumulativeCents ?? 0)),
    })),
  };
}
