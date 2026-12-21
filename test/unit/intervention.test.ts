import assert from 'node:assert/strict';
import test from 'node:test';
import type { CategoryScope, Zone } from '../../src/lib/domain.ts';
import { getCategories } from '../../src/lib/data.ts';
import { getInventoryHistory } from '../../src/lib/inventory-history.ts';
import { getInterventionSimulation } from '../../src/lib/intervention-simulation.ts';

const categories: readonly CategoryScope[] = ['all', 'raw', 'packaging', 'spares', 'finished'];
const zones: readonly Zone[] = ['EU', 'SA'];
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

for (const zone of zones) for (const category of categories) test(`${zone}/${category}: intervention conserves stock and changes future receipts only`, () => {
  const history = getInventoryHistory(category, zone);
  const before = JSON.stringify(history);
  const simulation = getInterventionSimulation(category, zone);
  const latest = history.months.at(-1);
  assert.ok(latest);
  assert.equal(simulation.openingCents, latest.stockCents);
  assert.equal(JSON.stringify(getInventoryHistory(category, zone)), before);
  assert.equal(simulation.points.length, 91);
  const selected = getCategories(zone).filter((item) => category === 'all' || item.key === category);
  assert.equal(sum(simulation.receiptLedger.map((item) => item.scheduledCents)), sum(selected.map((item) => item.riskReceiptsCents)));
  assert.equal(sum(simulation.consumptionLedger.map((item) => item.periodCents)), simulation.consumptionCents);
  const first = simulation.receiptLedger[0]; assert.ok(first);
  assert.equal(first.day, 10); assert.equal(first.preventedCents, 0); assert.equal(first.receivedCents, first.scheduledCents);
  for (const receipt of simulation.receiptLedger) {
    assert.ok(receipt.preventedCents >= 0 && receipt.preventedCents <= receipt.scheduledCents);
    assert.equal(receipt.receivedCents + receipt.preventedCents, receipt.scheduledCents);
    if (receipt.decisionDay !== null) assert.ok(receipt.decisionDay < receipt.day);
  }
  for (const point of simulation.points) {
    const due = simulation.receiptLedger.filter((item) => item.day <= point.day);
    const used = simulation.consumptionLedger[point.day]?.cumulativeCents ?? 0;
    assert.equal(point.noActionCents, simulation.openingCents + sum(due.map((item) => item.scheduledCents)) - used);
    assert.equal(point.withActionCents, simulation.openingCents + sum(due.map((item) => item.receivedCents)) - used);
    assert.ok(Object.entries(point).filter(([key]) => key.endsWith('Cents')).every(([, value]) => Number.isSafeInteger(value) && Number(value) >= 0));
    if (point.day < 40) assert.equal(point.withActionCents, point.noActionCents);
    if (point.day > 0 && ![10, 40, 70].includes(point.day)) {
      const previous = simulation.points[point.day - 1]; assert.ok(previous);
      assert.equal(previous.withActionCents - point.withActionCents, simulation.consumptionLedger[point.day]?.periodCents);
    }
  }
  const closing = simulation.points.at(-1); assert.ok(closing);
  assert.equal(closing.withActionCents, simulation.withActionClosingCents);
  assert.equal(closing.noActionCents, simulation.noActionClosingCents);
  assert.equal(simulation.noActionClosingCents - simulation.withActionClosingCents, simulation.preventedReceiptsCents);
  assert.equal(simulation.preventedReceiptsCents, Math.min(sum(simulation.receiptLedger.slice(1).map((item) => item.scheduledCents)), Math.max(0, simulation.noActionClosingCents - simulation.targetCents)));
  assert.equal(simulation.canReturnToRange, closing.withActionCents >= closing.lowerCents && closing.withActionCents <= closing.upperCents);
  assert.ok(simulation.targetCents >= latest.lowerCents && simulation.targetCents <= latest.upperCents);
  assert.ok([10, 12, 18, 25, 40, 55, 70, 90].every((day) => simulation.events.some((event) => event.day === day)));
  assert.match(simulation.events.find((event) => event.day === 18)?.detail ?? '', /not a real approval/);
  if (category === 'finished') assert.doesNotMatch(simulation.events.map((event) => `${event.title} ${event.detail}`).join(' '), /purchase order|purchase request|\bPR\b|\bPO\b/);
});

test('median is computed from actual history and no source array is sorted in place', () => {
  const history = getInventoryHistory('all', 'EU');
  const sorted = history.months.map((item) => item.stockCents).sort((a, b) => a - b);
  const median = Math.floor(((sorted[5] ?? 0) + (sorted[6] ?? 0)) / 2);
  const simulation = getInterventionSimulation('all', 'EU');
  assert.ok(simulation.points.every((point) => point.medianCents === median));
  assert.equal(history.months[0]?.month, '2025-10');
  assert.equal(history.months.at(-1)?.month, '2026-09');
});

test('portfolio points and ledgers exactly equal the sum of category schedules', () => {
  for (const zone of zones) {
    const portfolio = getInterventionSimulation('all', zone);
    const children = getCategories(zone).map((item) => getInterventionSimulation(item.key, zone));
    for (const [index, point] of portfolio.points.entries()) {
      assert.equal(point.noActionCents, sum(children.map((item) => item.points[index]?.noActionCents ?? 0)));
      assert.equal(point.withActionCents, sum(children.map((item) => item.points[index]?.withActionCents ?? 0)));
      assert.equal(portfolio.consumptionLedger[index]?.cumulativeCents, sum(children.map((item) => item.consumptionLedger[index]?.cumulativeCents ?? 0)));
    }
    for (const [index, receipt] of portfolio.receiptLedger.entries()) for (const field of ['scheduledCents', 'preventedCents', 'receivedCents'] as const) {
      assert.equal(receipt[field], sum(children.map((item) => item.receiptLedger[index]?.[field] ?? 0)));
    }
  }
});
