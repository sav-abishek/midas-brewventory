import assert from 'node:assert/strict';
import test from 'node:test';
import { getBenefit, getMaterial, getMaterials, getSpendSeries } from '../../src/lib/data.ts';
import type { Material, MaterialInputs, Zone } from '../../src/lib/domain.ts';
import { bindCase, caseKey, decodeWorkflow, effectiveMaterial, encodeWorkflow, getMaterialInputBounds, MAX_ACTION_COST_CENTS, newProgress, transitionWorkflow, validateMaterialInputs } from '../../src/lib/workflow.ts';
import type { CaseProgress } from '../../src/lib/workflow.ts';

const at = '2026-09-28T09:00:00.000Z';
function source(id = 'motor-15kw', zone: Zone = 'EU'): Material { const material = getMaterial(id, zone); assert.ok(material); return material; }
function persisted(material: Material, state = newProgress(material, 'EU')): string { return encodeWorkflow({ [caseKey('EU', material.id)]: state }); }
function complete(material: Material, initial?: CaseProgress): CaseProgress {
  let state = transitionWorkflow(initial, material, 'EU', { type: 'prepare' }, at);
  for (let index = 0; index < 3; index++) state = transitionWorkflow(state, material, 'EU', { type: 'approve' }, at);
  state = transitionWorkflow(state, material, 'EU', { type: 'execute' }, at);
  return transitionWorkflow(state, material, 'EU', { type: 'check' }, at);
}

test('shared input validation retains every existing scenario, unknown quotes and zero drafts', () => {
  for (const zone of ['EU', 'SA'] as const) for (const material of getMaterials(zone)) {
    assert.equal(validateMaterialInputs(material, { quantity: material.proposedQuantity, costsCents: material.costsCents }).success, true);
    assert.equal(validateMaterialInputs(material, { quantity: 0, costsCents: null }).success, true);
  }
  const blocked = { ...source(), proposedQuantity: 0, readiness: 'blocked' as const };
  const state = newProgress(blocked, 'EU');
  assert.equal(validateMaterialInputs(blocked, state.inputs).success, true);
  assert.equal(transitionWorkflow(state, blocked, 'EU', { type: 'prepare' }, at).status, 'draft');
});

test('quantity bounds come from the source proposal and safe gross multiplication', () => {
  const material = source(), bounds = getMaterialInputBounds(material);
  assert.equal(bounds.maxQuantity, material.proposedQuantity);
  assert.equal(bounds.maxCostsCents, MAX_ACTION_COST_CENTS);
  assert.ok(MAX_ACTION_COST_CENTS < Number.MAX_SAFE_INTEGER);
  const largePrice = { ...material, unitPriceCents: Number.MAX_SAFE_INTEGER };
  assert.equal(getMaterialInputBounds(largePrice).maxQuantity, 1);
  assert.equal(validateMaterialInputs(largePrice, { quantity: 2, costsCents: 0 }).success, false);
});

test('malformed quantities and costs reject without coercion', () => {
  const material = source();
  for (const quantity of [-1, 0.5, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER, material.proposedQuantity + 1, '1']) {
    assert.equal(validateMaterialInputs(material, { quantity, costsCents: 0 }).success, false);
  }
  for (const costsCents of [-1, 0.5, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER, MAX_ACTION_COST_CENTS + 1, '100']) {
    assert.equal(validateMaterialInputs(material, { quantity: 1, costsCents }).success, false);
  }
  assert.equal(validateMaterialInputs(material, { quantity: 1, costsCents: 0, injected: true }).success, false);
});

test('unsafe update costs never enter state or crash subsequent benefits and spend aggregation', () => {
  const material = source(), before = newProgress(material, 'EU');
  const rejected = transitionWorkflow(before, material, 'EU', { type: 'inputs', inputs: { costsCents: Number.MAX_SAFE_INTEGER } }, at);
  assert.deepEqual(rejected.inputs, before.inputs);
  assert.equal(rejected.status, 'stale'); assert.match(rejected.reason ?? '', /calculation range/);
  assert.doesNotThrow(() => getBenefit(effectiveMaterial(material, rejected.inputs)));
  assert.doesNotThrow(() => getSpendSeries('spares', 'action', 'EU', null, { [material.id]: rejected.inputs }));
});

test('the technical per-case cap leaves aggregate headroom for every known zone material', () => {
  for (const zone of ['EU', 'SA'] as const) {
    const inputs: Record<string, MaterialInputs> = {};
    for (const material of getMaterials(zone)) {
      const input = { quantity: material.proposedQuantity, costsCents: MAX_ACTION_COST_CENTS };
      assert.equal(validateMaterialInputs(material, input).success, true); inputs[material.id] = input;
    }
    assert.doesNotThrow(() => getSpendSeries('all', 'action', zone, null, inputs));
    assert.ok(getSpendSeries('all', 'action', zone, null, inputs).every(point => point.projectedCents === null || Number.isSafeInteger(point.projectedCents)));
  }
});

test('ordinary and unfavorable costs retain the unchanged financial calculation', () => {
  const material = source(), gross = getBenefit(material).grossCents;
  const edited = transitionWorkflow(undefined, material, 'EU', { type: 'inputs', inputs: { costsCents: gross + 100 } }, at);
  assert.equal(edited.inputs.costsCents, gross + 100);
  assert.deepEqual(getBenefit(effectiveMaterial(material, edited.inputs)), { grossCents: gross, costsCents: gross + 100, netCents: -100, measure: 'Purchase avoidance' });
  assert.equal(transitionWorkflow(edited, material, 'EU', { type: 'prepare' }, at).status, 'review');
});

test('restored drafts reject forged input and binding quantities before a renderer can evaluate them', () => {
  const material = source();
  const raw = JSON.parse(persisted(material));
  raw.entries[0].progress.inputs.quantity = Number.MAX_SAFE_INTEGER;
  raw.entries[0].progress.binding.quantity = Number.MAX_SAFE_INTEGER;
  assert.throws(() => decodeWorkflow(JSON.stringify(raw), getMaterial), /inputs.*source quantity|calculation limits/);
  const sourceOverflow = JSON.parse(persisted(material));
  sourceOverflow.entries[0].progress.inputs.quantity = material.proposedQuantity + 1;
  sourceOverflow.entries[0].progress.binding = bindCase(material, 'EU', sourceOverflow.entries[0].progress.inputs, 1);
  assert.throws(() => decodeWorkflow(JSON.stringify(sourceOverflow), getMaterial), /inputs.*source quantity/);
});

test('restored states reject oversized costs for both draft and stale cases', () => {
  const material = source();
  for (const status of ['draft', 'stale']) {
    const raw = JSON.parse(persisted(material));
    raw.entries[0].progress.status = status;
    raw.entries[0].progress.inputs.costsCents = Number.MAX_SAFE_INTEGER;
    raw.entries[0].progress.binding.costsCents = Number.MAX_SAFE_INTEGER;
    assert.throws(() => decodeWorkflow(JSON.stringify(raw), getMaterial), /inputs.*calculation limits/);
  }
});

test('source-bound forged historical binding quantities are rejected without losing valid history', () => {
  const material = source(), finished = complete(material);
  assert.equal(finished.status, 'complete');
  assert.deepEqual(decodeWorkflow(persisted(material, finished), getMaterial)[caseKey('EU', material.id)], finished);
  const changed = transitionWorkflow(finished, material, 'EU', { type: 'inputs', inputs: { quantity: 10 } }, at);
  const restored = decodeWorkflow(persisted(material, changed), getMaterial)[caseKey('EU', material.id)];
  assert.deepEqual(restored?.receipts, finished.receipts); assert.equal(restored?.inputs.quantity, 10);
  const forged = JSON.parse(persisted(material, changed));
  forged.entries[0].progress.events[0].binding.quantity = Number.MAX_SAFE_INTEGER;
  assert.throws(() => decodeWorkflow(JSON.stringify(forged), getMaterial), /binding inputs/);
});

test('normal existing zone sessions restore with the same schema, inputs, bindings and receipt history', () => {
  const store = Object.fromEntries((['EU', 'SA'] as const).flatMap(zone => getMaterials(zone).map(material => [caseKey(zone, material.id), newProgress(material, zone)])));
  const encoded = encodeWorkflow(store), decoded = decodeWorkflow(encoded, getMaterial);
  assert.equal(JSON.parse(encoded).version, 1); assert.deepEqual(decoded, store);
  assert.equal(Object.isFrozen(decoded), true);
});
