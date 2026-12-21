import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { categories, categoryName, filterMaterials, getBenefit, getMaterial, getScenario, getCategories, getMaterials, getPlants, getSpendSeries, getCategorySignals, materials, plants } from '../../src/lib/data.ts';
import type { CategoryScope, Material, Scenario, TrendPoint } from '../../src/lib/domain.ts';

const scopes: readonly CategoryScope[] = ['all', 'raw', 'packaging', 'spares', 'finished'];
const scenarios: readonly Scenario[] = ['normal', 'risk', 'action'];
const add = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

function material(id: string): Material {
  const result = getMaterial(id);
  assert.ok(result, `Expected fixture ${id}`);
  return result;
}

function point(scope: CategoryScope, scenario: Scenario, day: number): TrendPoint {
  const result = getScenario(scope, scenario).series.find((item) => item.day === day);
  assert.ok(result, `Expected day ${day} in ${scope}/${scenario}`);
  return result;
}

test('the fixture has four categories, fifteen distinct cases and fictional plants', () => {
  assert.deepEqual(categories.map((item) => item.key), ['raw', 'packaging', 'spares', 'finished']);
  assert.equal(materials.length, 15);
  assert.equal(new Set(materials.map((item) => item.id)).size, 15);
  assert.equal(new Set(materials.map((item) => item.code)).size, 15);
  assert.equal(materials.filter((item) => item.avoidsPurchase).length, 7);
  assert.equal(materials.filter((item) => item.readiness === 'blocked').length, 1);
  assert.deepEqual(plants, ['Cedar Plant', 'Harbor Plant', 'Linden Plant']);
  assert.ok(materials.every((item) => plants.includes(item.plant) && (!item.sourcePlant || plants.includes(item.sourcePlant))));
});

test('all monetary and quantity inputs are nonnegative safe integers with one explicit unknown cost', () => {
  for (const item of materials) {
    for (const value of [item.stockQuantity, item.requiredQuantity, item.proposedQuantity, item.unitPriceCents, item.bookValueCents, item.ageDays]) {
      assert.ok(Number.isSafeInteger(value) && value >= 0);
    }
    assert.ok(item.proposedQuantity <= item.stockQuantity);
    if (item.avoidsPurchase) assert.ok(item.proposedQuantity <= item.requiredQuantity);
    if (item.costsCents !== null) assert.ok(Number.isSafeInteger(item.costsCents) && item.costsCents > 0);
    const benefit = getBenefit(item);
    assert.ok(Number.isSafeInteger(benefit.grossCents));
    assert.equal(benefit.grossCents, item.proposedQuantity * item.unitPriceCents);
  }
  assert.equal(materials.filter((item) => item.costsCents === null).length, 1);
});

test('the normal, risk and conditional action balances reconcile to the declared assumptions', () => {
  const normal = getScenario('all', 'normal');
  const risk = getScenario('all', 'risk');
  const action = getScenario('all', 'action');
  assert.equal(normal.openingCents, 2_480_000_000);
  assert.equal(normal.receiptsCents, 420_000_000);
  assert.equal(normal.consumptionCents, 420_000_000);
  assert.equal(normal.closingCents, normal.openingCents);
  assert.equal(risk.receiptsCents, 840_000_000);
  assert.equal(risk.closingCents, 2_900_000_000);
  assert.equal(action.receiptsCents, risk.receiptsCents);
  assert.equal(action.avoidedReceiptsCents, 240_000_000);
  assert.equal(action.closingCents, 2_660_000_000);
  assert.equal(risk.closingCents - action.closingCents, action.avoidedReceiptsCents);
});

test('every scope and scenario balances exactly and keeps the current stock unchanged', () => {
  for (const scope of scopes) {
    const opening = getScenario(scope, 'normal').openingCents;
    for (const scenario of scenarios) {
      const snapshot = getScenario(scope, scenario);
      assert.equal(snapshot.openingCents, opening);
      assert.equal(snapshot.closingCents, snapshot.openingCents + snapshot.receiptsCents - snapshot.consumptionCents - snapshot.avoidedReceiptsCents);
      assert.ok(snapshot.avoidedReceiptsCents <= snapshot.receiptsCents);
      assert.equal(point(scope, scenario, 0).historicalCents, opening);
      assert.equal(point(scope, scenario, 0).baselineCents, opening);
      assert.equal(point(scope, scenario, 0).proposedCents, opening);
      assert.equal(point(scope, scenario, 90).proposedCents, snapshot.closingCents);
      assert.equal(add(snapshot.ageBuckets.map((item) => item.valueCents)), opening);
    }
  }
});

test('category totals and every chart point add back to the network without rounding drift', () => {
  for (const scenario of scenarios) {
    const network = getScenario('all', scenario);
    const categorySnapshots = categories.map((item) => getScenario(item.key, scenario));
    for (const field of ['openingCents', 'receiptsCents', 'consumptionCents', 'closingCents', 'avoidedReceiptsCents'] as const) {
      assert.equal(network[field], add(categorySnapshots.map((item) => item[field])));
    }
    for (const [index, networkPoint] of network.series.entries()) {
      for (const field of ['historicalCents', 'baselineCents', 'proposedCents'] as const) {
        const values = categorySnapshots.map((item) => item.series[index]?.[field]);
        if (networkPoint[field] === null) {
          assert.ok(values.every((value) => value === null));
        } else {
          assert.ok(values.every((value) => typeof value === 'number'));
          assert.equal(networkPoint[field], add(values as number[]));
        }
      }
    }
  }
});

test('the historical and forecast series show receipt jumps and consumption declines', () => {
  for (const scope of scopes) {
    const historyBefore = point(scope, 'normal', -81).historicalCents;
    const historyAfter = point(scope, 'normal', -80).historicalCents;
    const historyLater = point(scope, 'normal', -61).historicalCents;
    assert.ok(historyBefore !== null && historyAfter !== null && historyLater !== null);
    assert.ok(historyAfter > historyBefore);
    assert.ok(historyLater < historyAfter);
    const before = point(scope, 'risk', 9).baselineCents;
    const after = point(scope, 'risk', 10).baselineCents;
    const later = point(scope, 'risk', 29).baselineCents;
    assert.ok(before !== null && after !== null && later !== null);
    assert.ok(after > before);
    assert.ok(later < after);
    assert.ok(getScenario(scope, 'risk').series.some((item) => item.day === 30));
    assert.ok(getScenario(scope, 'risk').series.some((item) => item.day === 60));
    assert.ok(getScenario(scope, 'risk').series.some((item) => item.day === 90));
  }
});

test('actions change future receipts only, never historical data or current age cohorts', () => {
  const risk = getScenario('all', 'risk');
  const action = getScenario('all', 'action');
  assert.deepEqual(action.series.filter((item) => item.day <= 0), risk.series.filter((item) => item.day <= 0));
  assert.deepEqual(action.ageBuckets, risk.ageBuckets);
  assert.deepEqual(action.ageBuckets, getScenario('all', 'normal').ageBuckets);
  assert.equal(point('all', 'action', 9).proposedCents, point('all', 'risk', 9).baselineCents);
  assert.ok((point('all', 'action', 10).proposedCents ?? 0) < (point('all', 'risk', 10).baselineCents ?? 0));
});

test('explicit empty selection applies no actions while null uses the curated scenario', () => {
  const none = getScenario('all', 'action', []);
  assert.equal(none.avoidedReceiptsCents, 0);
  assert.equal(none.closingCents, getScenario('all', 'risk').closingCents);
  assert.equal(getScenario('all', 'action', null).avoidedReceiptsCents, 240_000_000);
  assert.deepEqual(getScenario('all', 'action'), getScenario('all', 'action', null));
});

test('duplicate references to the same purchase event are counted once and order does not matter', () => {
  const once = getScenario('all', 'action', ['motor-15kw', 'pilsner-malt']);
  const repeated = getScenario('all', 'action', ['motor-15kw', 'pilsner-malt', 'motor-15kw', 'pilsner-malt']);
  assert.deepEqual(repeated, once);
  assert.deepEqual(getScenario('all', 'action', ['pilsner-malt', 'motor-15kw']), once);
  assert.equal(once.avoidedReceiptsCents, 72_000_000);
});

test('unknown, prototype-looking and out-of-scope IDs do not create value', () => {
  assert.equal(getMaterial('missing'), undefined);
  assert.equal(getScenario('all', 'action', ['missing', '__proto__', 'constructor']).avoidedReceiptsCents, 0);
  assert.equal(getScenario('raw', 'action', ['motor-15kw', 'gold-crown']).avoidedReceiptsCents, 0);
  assert.equal(getScenario('spares', 'action', ['motor-15kw', 'missing']).avoidedReceiptsCents, 12_000_000);
});

test('finished goods, recovery and blocked protected stock cannot reduce network receipts', () => {
  const blocked = material('lager-cases');
  assert.equal(blocked.readiness, 'blocked');
  assert.equal(blocked.avoidsPurchase, false);
  assert.match(blocked.blockers.join(' '), /protected/i);
  assert.equal(getScenario('all', 'action', ['lager-cases', 'recovery-lot']).avoidedReceiptsCents, 0);
  assert.equal(getScenario('finished', 'action').closingCents, getScenario('finished', 'risk').closingCents);
  assert.equal(getBenefit(blocked).measure, 'Stock to redeploy');
  assert.equal(getBenefit(blocked).netCents, null);
});

test('each purchase reduction fits its category inflow and the seven cases sum to $2.4m', () => {
  const expected = { raw: 90_000_000, packaging: 130_000_000, spares: 20_000_000, finished: 0 };
  for (const category of categories) {
    const scenario = getScenario(category.key, 'action');
    assert.equal(scenario.avoidedReceiptsCents, expected[category.key]);
    assert.ok(scenario.avoidedReceiptsCents <= category.normalReceiptsCents);
    assert.ok(scenario.avoidedReceiptsCents <= category.riskReceiptsCents);
  }
  assert.equal(add(materials.filter((item) => item.avoidsPurchase).map((item) => getBenefit(item).grossCents)), 240_000_000);
});

test('known costs reduce financial benefit but never the physical stock projection', () => {
  const motor = material('motor-15kw');
  assert.deepEqual(getBenefit(motor), { grossCents: 12_000_000, costsCents: 650_000, netCents: 11_350_000, measure: 'Purchase avoidance' });
  const snapshot = getScenario('all', 'action', [motor.id]);
  assert.equal(getScenario('all', 'risk').closingCents - snapshot.closingCents, 12_000_000);
  assert.notEqual(snapshot.avoidedReceiptsCents, getBenefit(motor).netCents);
});

test('a missing recovery cost stays unknown and does not affect purchase avoidance', () => {
  const recovery = material('repairable-pumps');
  assert.equal(recovery.readiness, 'review');
  assert.deepEqual(getBenefit(recovery), { grossCents: 450_000, costsCents: null, netCents: null, measure: 'Recovery estimate' });
  assert.equal(getScenario('spares', 'action', [recovery.id]).avoidedReceiptsCents, 0);
  assert.ok(recovery.blockers.some((item) => item.includes('quote')));
});

test('recovery uses an indicative recovery price and keeps book value separate', () => {
  const recovery = material('recovery-lot');
  assert.deepEqual(getBenefit(recovery), { grossCents: 4_200_000, costsCents: 600_000, netCents: 3_600_000, measure: 'Recovery estimate' });
  assert.equal(recovery.bookValueCents, 18_000_000);
  assert.notEqual(getBenefit(recovery).grossCents, recovery.bookValueCents);
  assert.match(recovery.evidence.join(' '), /recovery price, not a purchase price/i);
});

test('current age buckets have explicit non-overlapping boundaries and preserve unknown age', () => {
  const buckets = getScenario('all', 'normal').ageBuckets;
  assert.deepEqual(buckets.map((item) => item.label), ['0–90 days', '91–180 days', '181–365 days', '366–1,095 days', '1,096–1,825 days', 'Over 1,825 days', 'Age unknown']);
  assert.equal(buckets.find((item) => item.label === 'Age unknown')?.valueCents, 70_000_000);
  assert.equal(buckets.find((item) => item.label === 'Over 1,825 days')?.valueCents, 85_000_000);
  assert.equal(buckets.find((item) => item.label === 'Age unknown')?.review, true);
});

test('the case sample is not presented as the whole network inventory ledger', () => {
  for (const category of categories) {
    const sampledBookValue = add(materials.filter((item) => item.category === category.key).map((item) => item.bookValueCents));
    assert.ok(sampledBookValue > 0 && sampledBookValue < category.stockCents);
  }
});

test('filters combine category, action, receiving plant and case-insensitive search', () => {
  assert.equal(filterMaterials({ category: 'all' }).length, 15);
  assert.deepEqual(filterMaterials({ category: 'raw', action: 'move' }).map((item) => item.id), ['pilsner-malt', 'maize-grits']);
  assert.deepEqual(filterMaterials({ category: 'all', plant: 'Harbor Plant' }).map((item) => item.id), ['motor-15kw', 'pilsner-malt', 'amber-bottle', 'repairable-pumps', 'export-lager']);
  assert.deepEqual(filterMaterials({ category: 'all', query: '  eU-PK-3102  ' }).map((item) => item.id), ['printed-carton']);
  assert.deepEqual(filterMaterials({ category: 'all', query: 'mAiZe' }).map((item) => item.id), ['maize-grits']);
  assert.equal(filterMaterials({ category: 'finished', action: 'buy-less' }).length, 0);
  assert.equal(filterMaterials({ category: 'all', query: 'No matching material' }).length, 0);
  assert.ok(filterMaterials({ category: 'all', query: 'Linden Plant' }).some((item) => item.id === 'maize-grits'));
  assert.equal(categoryName('all'), 'All categories');
  assert.equal(categoryName('spares'), 'Spare parts');
});

test('unsafe, fractional or negative monetary inputs fail explicitly rather than create a number', () => {
  const base = material('motor-15kw');
  for (const overrides of [
    { proposedQuantity: -1 },
    { proposedQuantity: 0.5 },
    { proposedQuantity: Number.MAX_SAFE_INTEGER },
    { unitPriceCents: -1 },
    { unitPriceCents: Number.NaN },
    { unitPriceCents: Number.POSITIVE_INFINITY },
    { costsCents: -1 },
  ]) {
    assert.throws(() => getBenefit({ ...base, ...overrides }), RangeError);
  }
  assert.equal(getBenefit({ ...base, proposedQuantity: 1, unitPriceCents: 1, costsCents: 2 }).netCents, -1);
});

test('the source manifest matches the fixture hash, counts and non-overlap groups', () => {
  const manifest = JSON.parse(readFileSync(new URL('../../public/scenario-manifest.json', import.meta.url), 'utf8')) as {
    classification: string;
    currency: string;
    counts: { categories: number; materials: number; linkedPurchaseCases: number };
    hashes: { path: string; sha256: string }[];
    financialClaims: { zone: 'EU' | 'SA'; caseId: string; nonOverlapGroup: string; grossCents: number }[];
  };
  assert.equal(manifest.classification, 'SYNTHETIC');
  assert.equal(manifest.currency, 'USD');
  assert.equal(manifest.counts.categories, categories.length);
  assert.equal(manifest.counts.materials, getMaterials('EU').length + getMaterials('SA').length);
  assert.equal(manifest.counts.linkedPurchaseCases, 14);
  const dataHash = manifest.hashes.find((item) => item.path === 'src/lib/data.ts');
  assert.ok(dataHash);
  assert.equal(dataHash.sha256, createHash('sha256').update(readFileSync(new URL('../../src/lib/data.ts', import.meta.url))).digest('hex'));
  assert.equal(new Set(manifest.financialClaims.map((item) => item.nonOverlapGroup)).size, 30);
  for (const claim of manifest.financialClaims) {
    const item = getMaterial(claim.caseId, claim.zone);
    assert.ok(item);
    assert.equal(claim.grossCents, getBenefit(item).grossCents);
  }
});

test('both zones cover every stage and isolate their cases and stock balances', () => {
  const expectedStages = ['Request made', 'Request approved', 'Order placed', 'Stock received', 'Invoice received', 'Paid', 'Stock already here', 'Made', 'In stock', 'Sent', 'Delivered'];
  for (const zone of ['EU', 'SA'] as const) {
    assert.equal(getCategories(zone).length, 4);
    assert.equal(getMaterials(zone).length, 15);
    assert.equal(getPlants(zone).length, 3);
    assert.deepEqual([...new Set(getMaterials(zone).map((item) => item.stage))].sort(), [...expectedStages].sort());
    assert.ok(getMaterials(zone).filter((item) => item.category === 'finished').every((item) => item.action !== 'buy-less' && !item.avoidsPurchase));
    assert.equal(filterMaterials({ zone, category: 'all', stage: 'Request approved' }).length, 3);
    for (const scenario of scenarios) {
      const snapshot = getScenario('all', scenario, null, zone);
      assert.equal(snapshot.closingCents, snapshot.openingCents + snapshot.receiptsCents - snapshot.consumptionCents - snapshot.avoidedReceiptsCents);
      assert.equal(add(snapshot.ageBuckets.map((item) => item.valueCents)), snapshot.openingCents);
      assert.equal(add(getCategories(zone).map((item) => getScenario(item.key, scenario, null, zone).closingCents)), snapshot.closingCents);
    }
  }
  assert.equal(getMaterial('motor-15kw', 'SA'), undefined);
  assert.equal(getMaterial('sa-motor-15kw', 'EU'), undefined);
  assert.equal(getScenario('all', 'action', ['motor-15kw'], 'SA').avoidedReceiptsCents, 0);
  assert.equal(getScenario('all', 'normal', null, 'SA').openingCents, 1_612_000_000);
  assert.equal(getScenario('all', 'action', null, 'SA').avoidedReceiptsCents, 153_600_000);
});

test('edited quantities clamp safely and costs do not alter stock projections', () => {
  const selected = ['motor-15kw', 'motor-15kw'];
  const inputs = { 'motor-15kw': { quantity: 10, costsCents: 1_000_000 } };
  assert.equal(getScenario('spares', 'action', selected, 'EU', inputs).avoidedReceiptsCents, 6_000_000);
  assert.equal(getScenario('spares', 'action', selected, 'EU', { 'motor-15kw': { quantity: 999, costsCents: 0 } }).avoidedReceiptsCents, 12_000_000);
  assert.equal(getScenario('spares', 'action', selected, 'EU', { 'motor-15kw': { quantity: -1, costsCents: 0 } }).avoidedReceiptsCents, 0);
  assert.equal(getScenario('spares', 'action', selected, 'EU', { 'motor-15kw': { quantity: Number.NaN, costsCents: null } }).avoidedReceiptsCents, 0);
  assert.deepEqual(getScenario('all', 'risk', selected, 'EU', inputs), getScenario('all', 'risk'));
});

test('period spending aligns with inventory dates and reconciles purchases plus known incremental costs', () => {
  for (const zone of ['EU', 'SA'] as const) for (const scenario of scenarios) {
    const series = getSpendSeries('all', scenario, zone);
    assert.deepEqual(series.map((item) => item.day), [-90, -61, -31, 0, 30, 60, 90]);
    assert.ok(series.every((item) => getScenario('all', scenario, null, zone).series.some((point) => point.day === item.day)));
    assert.ok(series.filter((item) => item.day <= 0).every((item) => item.actualCents !== null && item.projectedCents === null));
    assert.ok(series.filter((item) => item.day > 0).every((item) => item.actualCents === null && item.projectedCents !== null));
    const snapshot = getScenario('all', scenario, null, zone);
    const costs = scenario === 'action' ? add(getMaterials(zone).filter((item) => item.avoidsPurchase).map((item) => item.costsCents ?? 0)) : 0;
    assert.equal(add(series.filter((item) => item.day > 0).map((item) => item.projectedCents ?? 0)), snapshot.receiptsCents - snapshot.avoidedReceiptsCents + costs);
    for (const [index, point] of series.entries()) {
      assert.equal(point.budgetCents, add(getCategories(zone).map((item) => getSpendSeries(item.key, scenario, zone)[index]?.budgetCents ?? 0)));
      if (point.projectedCents !== null) assert.equal(point.projectedCents, add(getCategories(zone).map((item) => getSpendSeries(item.key, scenario, zone)[index]?.projectedCents ?? 0)));
    }
  }
  const missing = getSpendSeries('spares', 'action', 'EU', ['motor-15kw'], { 'motor-15kw': { quantity: 20, costsCents: null } });
  assert.ok(missing.filter((item) => item.day > 0).every((item) => item.projectedCents === null));
  const excluded = getSpendSeries('all', 'action', 'EU', ['recovery-lot', 'lager-cases']);
  assert.deepEqual(excluded, getSpendSeries('all', 'risk', 'EU'));
});

test('category context is explicit and business copy does not repeat provenance labels', () => {
  for (const zone of ['EU', 'SA'] as const) {
    for (const category of scopes) {
      const signals = getCategorySignals(category, zone);
      assert.ok(signals.title && signals.unit && signals.points.length);
      assert.ok(signals.points.every((item) => Number.isFinite(item.actual) && Number.isFinite(item.forecast)));
    }
    for (const item of getMaterials(zone)) {
      assert.ok(!/synthetic/i.test([item.issue, item.recommendation, ...item.evidence].join(' ')));
      assert.ok((item.protectedQuantity ?? 0) <= item.stockQuantity);
      if (item.category === 'finished') assert.ok((item.remainingLifeDays ?? 0) > 0);
      if (item.category === 'packaging') assert.ok(item.formatCompatibility);
      if (item.category === 'raw') assert.ok(item.procurementException);
    }
  }
  assert.equal(getMaterial('motor-15kw')?.protectedQuantity, 12);
});

test('raw-material outlook separates future consumption from its historical plan', () => {
  const eu = getCategorySignals('raw', 'EU');
  assert.deepEqual(eu.points, [
    { label: 'Apr', actual: 170, forecast: 175 },
    { label: 'May', actual: 180, forecast: 180 },
    { label: 'Jun', actual: 175, forecast: 185 },
    { label: 'Jul', actual: 260, forecast: 185 },
    { label: 'Aug', actual: 180, forecast: 190 },
    { label: 'Sep', actual: 185, forecast: 195 },
  ]);
  assert.deepEqual(eu.outlook, [{ label: 'Oct', forecast: 195 }, { label: 'Nov', forecast: 200 }, { label: 'Dec', forecast: 205 }]);
  assert.equal(add(eu.outlook.map(item => item.forecast)), 600);
  assert.equal(add(eu.points.slice(-3).map(item => item.actual)), 625);
});

test('South Africa raw-material forecast scales to book-cost consumption without future actuals', () => {
  const sa = getCategorySignals('raw', 'SA');
  assert.deepEqual(sa.outlook, [{ label: 'Oct', forecast: 158.44 }, { label: 'Nov', forecast: 162.5 }, { label: 'Dec', forecast: 166.56 }]);
  assert.equal(add(sa.outlook.map(item => item.forecast)), 487.5);
  assert.equal(add(sa.points.slice(-3).map(item => item.actual)), 507.81);
  for (const category of ['all', 'spares', 'packaging', 'finished'] as const) assert.equal(getCategorySignals(category, 'SA').outlook, undefined);
});
