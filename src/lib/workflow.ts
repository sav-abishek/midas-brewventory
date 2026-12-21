import { z } from 'zod';
import { getBenefit, getCategories, getMaterials } from './data.ts';
import type { Material, MaterialInputs, Zone } from './domain.ts';

export const SIMULATION_LABEL = 'SIMULATED — NO SAP TRANSACTION CREATED' as const;
export const WORKFLOW_STORAGE_KEY = 'abi-studio:workflow:v1';
export const MAX_STORAGE_LENGTH = 600_000;

// A representation limit, not an eligibility or profitability rule. Reserve the
// largest zone's receipt baseline before sharing integer capacity across every
// known material in that zone, so aggregate costs plus receipts remain safe.
const workflowZones: readonly Zone[] = ['EU', 'SA'];
const largestReceiptBaseline = workflowZones.reduce((largest, zone) => {
  const total = getCategories(zone).reduce((sum, category) => sum + BigInt(Math.max(category.normalReceiptsCents, category.riskReceiptsCents)), 0n);
  return total > largest ? total : largest;
}, 0n);
const largestMaterialCount = Math.max(1, ...workflowZones.map(zone => getMaterials(zone).length));
export const MAX_ACTION_COST_CENTS = Number((BigInt(Number.MAX_SAFE_INTEGER) - largestReceiptBaseline) / BigInt(largestMaterialCount));

const integer = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const inputsSchema = z.object({ quantity: integer, costsCents: integer.nullable() }).strict();
const text = z.string().max(600);
const bindingSchema = z.object({
  caseId: text, snapshotId: text, policyId: text, calculationId: text, candidateId: text,
  quantity: integer, costsCents: integer.nullable(), revision: integer,
}).strict();
const draftSchema = z.object({ purchaseQuantity: integer, transferQuantity: integer, recoveryQuantity: integer }).strict();
const receiptSchema = z.object({
  label: z.literal(SIMULATION_LABEL), reference: text, idempotencyKey: text, binding: bindingSchema,
  before: draftSchema, after: draftSchema, readback: draftSchema,
  reconciliation: z.enum(['pending', 'matched']), createdAt: text,
}).strict();
const eventSchema = z.object({
  id: text, label: text, at: text, binding: bindingSchema, actor: z.literal('Local demo user'),
}).strict();
const resultSchema = z.object({ grossCents: integer, costsCents: integer.nullable(), netCents: z.number().int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).nullable(), reference: text }).strict();
const progressSchema = z.object({
  status: z.enum(['draft', 'review', 'ready', 'check', 'complete', 'declined', 'stale', 'failed']),
  approvals: z.array(text).max(3), roles: z.array(text).max(3), events: z.array(eventSchema).max(250),
  result: resultSchema.nullable(), reason: text.nullable(), binding: bindingSchema,
  inputs: inputsSchema,
  receipts: z.array(receiptSchema).max(50), receipt: receiptSchema.nullable(),
  analysisState: z.enum(['ready', 'blocked', 'needs_evidence']),
  decisionState: z.enum(['pending', 'approved', 'rejected', 'stale']),
  executionState: z.enum(['not_requested', 'simulated']),
  benefitState: z.literal('estimated'),
}).strict();
const storeSchema = z.object({ version: z.literal(1), entries: z.array(z.object({ zone: z.enum(['EU', 'SA']), id: z.string().max(80), progress: progressSchema }).strict()).max(60) }).strict();

export type CaseBinding = z.infer<typeof bindingSchema>;
export type SimulatedReceipt = z.infer<typeof receiptSchema>;
export type CaseProgress = z.infer<typeof progressSchema>;
export type WorkflowStore = Readonly<Record<string, CaseProgress>>;
export type WorkflowCommand =
  | { type: 'inputs'; inputs: Partial<MaterialInputs> }
  | { type: 'prepare' | 'approve' | 'execute' | 'check' | 'revise' | 'reset' }
  | { type: 'decline'; reason: string };

export function getMaterialInputBounds(material: Material): { maxQuantity: number; maxCostsCents: number } {
  const sourceValid = Number.isSafeInteger(material.proposedQuantity) && material.proposedQuantity >= 0 && Number.isSafeInteger(material.unitPriceCents) && material.unitPriceCents >= 0;
  const safeGrossQuantity = sourceValid && material.unitPriceCents > 0 ? Number(BigInt(Number.MAX_SAFE_INTEGER) / BigInt(material.unitPriceCents)) : material.proposedQuantity;
  return { maxQuantity: sourceValid ? Math.min(material.proposedQuantity, safeGrossQuantity) : 0, maxCostsCents: MAX_ACTION_COST_CENTS };
}

/** Draft validation permits zero and an unknown quote; preparing review is stricter. */
export function validateMaterialInputs(material: Material, input: unknown): { success: true; inputs: MaterialInputs } | { success: false; error: string } {
  const parsed = inputsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: 'Enter a nonnegative whole quantity and a cost in whole cents, or leave the quote unknown.' };
  const bounds = getMaterialInputBounds(material), inputs = parsed.data;
  if (inputs.quantity > bounds.maxQuantity) return { success: false, error: `Choose a whole quantity from 0 to ${bounds.maxQuantity}.` };
  if (inputs.costsCents !== null && inputs.costsCents > bounds.maxCostsCents) return { success: false, error: 'This cost exceeds the supported calculation range.' };
  try { getBenefit(effectiveMaterial(material, inputs)); } catch { return { success: false, error: 'The proposed amount is outside the supported calculation range.' }; }
  return { success: true, inputs };
}

export function caseKey(zone: Zone, id: string): string { return `${zone}:${id}`; }

export function freezeWorkflow<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeWorkflow(child);
    Object.freeze(value);
  }
  return value;
}

// Content fingerprint for change detection only; this is not authentication.
function fingerprint(value: unknown): string {
  let valueHash = 0xcbf29ce484222325n;
  for (const char of JSON.stringify(value)) valueHash = BigInt.asUintN(64, (valueHash ^ BigInt(char.codePointAt(0) ?? 0)) * 0x100000001b3n);
  return valueHash.toString(16).padStart(16, '0');
}

export function rolesFor(material: Material): string[] {
  return ['Technical reviewer', 'Stock owner', material.action === 'recover' ? 'Disposition owner' : material.avoidsPurchase ? 'Buyer' : 'Receiving owner'];
}

export function bindCase(material: Material, zone: Zone, inputs: MaterialInputs, revision: number): CaseBinding {
  return {
    caseId: caseKey(zone, material.id), snapshotId: `STUDIO-${zone}-20260924-${fingerprint(material)}`,
    policyId: 'STUDIO-DEMO-POLICY-1', calculationId: `STUDIO-CALC-1-${fingerprint([material.unitPriceCents, material.avoidsPurchase, material.action, inputs])}`,
    candidateId: `${zone}:${material.id}:${material.action}`, quantity: inputs.quantity, costsCents: inputs.costsCents, revision,
  };
}

function equalBinding(a: CaseBinding, b: CaseBinding): boolean { return JSON.stringify(a) === JSON.stringify(b); }

export function effectiveMaterial(material: Material, inputs?: MaterialInputs): Material {
  return inputs ? { ...material, proposedQuantity: inputs.quantity, costsCents: inputs.costsCents } : material;
}

function inputProblem(material: Material, inputs: MaterialInputs): string | null {
  const validated = validateMaterialInputs(material, inputs);
  if (!validated.success) return validated.error;
  if (inputs.quantity <= 0) return `Choose a whole quantity from 1 to ${getMaterialInputBounds(material).maxQuantity}.`;
  if (inputs.costsCents === null) return 'Add the estimated action costs before preparing review.';
  if (material.readiness === 'blocked') return material.blockers.join(' ').slice(0, 600) || 'Required material evidence is missing.';
  return null;
}

export function newProgress(material: Material, zone: Zone): CaseProgress {
  const inputs = { quantity: material.proposedQuantity, costsCents: material.costsCents };
  return {
    status: 'draft', approvals: [], roles: rolesFor(material), events: [], result: null, reason: null,
    inputs, binding: bindCase(material, zone, inputs, 1), receipts: [], receipt: null,
    analysisState: material.readiness === 'blocked' ? 'blocked' : material.costsCents === null ? 'needs_evidence' : 'ready',
    decisionState: 'pending', executionState: 'not_requested', benefitState: 'estimated',
  };
}

export function currentProgress(saved: CaseProgress | undefined, material: Material, zone: Zone): CaseProgress {
  const state = saved ?? newProgress(material, zone);
  if (equalBinding(state.binding, bindCase(material, zone, state.inputs, state.binding.revision))) return state;
  return { ...state, status: 'stale', approvals: [], result: null, reason: 'The material evidence changed. Prepare a new review.', decisionState: 'stale' };
}

function append(state: CaseProgress, label: string, at: string): CaseProgress {
  return { ...state, events: [...state.events, { id: `${state.binding.caseId}:${state.events.length + 1}`, label, at, binding: { ...state.binding }, actor: 'Local demo user' }] };
}

function draftFor(material: Material, quantity: number): SimulatedReceipt['before'] {
  return { purchaseQuantity: material.avoidsPurchase ? material.requiredQuantity - quantity : material.requiredQuantity, transferQuantity: material.action === 'move' ? quantity : 0, recoveryQuantity: material.action === 'recover' ? quantity : 0 };
}

function operationKey(binding: CaseBinding): string {
  // A repeated review of identical facts reuses the same operation and value.
  const operation = { ...binding, revision: 0 };
  return `STUDIO-SIM-${fingerprint(operation)}`;
}

export function transitionWorkflow(saved: CaseProgress | undefined, material: Material, zone: Zone, command: WorkflowCommand, at: string): CaseProgress {
  let state = currentProgress(saved, material, zone);
  if (state.events.length >= 249) return { ...state, reason: 'This tab has reached its demo history limit. Start a new tab to continue.' };
  if (saved && state !== saved) state = append(state, 'Material evidence changed; previous decisions are stale.', at);
  const liveBinding = () => bindCase(material, zone, state.inputs, state.binding.revision);
  const failed = (reason: string) => append({ ...state, reason }, reason, at);

  if (command.type === 'inputs') {
    const nextInputs = { ...state.inputs, ...command.inputs };
    const validated = validateMaterialInputs(material, nextInputs);
    if (!validated.success) {
      return append({ ...state, status: 'stale', approvals: [], result: null, decisionState: 'stale', reason: validated.error }, 'Invalid input; review must be prepared again.', at);
    }
    if (nextInputs.quantity === state.inputs.quantity && nextInputs.costsCents === state.inputs.costsCents) return state;
    const changedReview = state.status !== 'draft';
    return append({ ...state, inputs: nextInputs, binding: bindCase(material, zone, nextInputs, state.binding.revision + 1),
      status: changedReview ? 'stale' : 'draft', approvals: [], result: null, receipt: null,
      decisionState: changedReview ? 'stale' : 'pending', executionState: 'not_requested',
      analysisState: material.readiness === 'blocked' ? 'blocked' : nextInputs.costsCents === null ? 'needs_evidence' : 'ready',
      reason: changedReview ? 'Quantity or costs changed. Prepare a new review.' : null,
    }, changedReview ? 'Inputs changed; previous decisions are stale.' : 'Draft quantity or costs updated.', at);
  }

  if (command.type === 'reset' || command.type === 'revise') {
    const next = command.type === 'reset' ? newProgress(material, zone) : { ...newProgress(material, zone), inputs: state.inputs };
    return append({ ...next, analysisState: material.readiness === 'blocked' ? 'blocked' : next.inputs.costsCents === null ? 'needs_evidence' : 'ready', binding: bindCase(material, zone, next.inputs, state.binding.revision + 1), events: state.events, receipts: state.receipts }, command.type === 'reset' ? 'Draft reset; earlier history retained.' : 'Review reopened; earlier decisions retained in history.', at);
  }

  if (command.type === 'prepare') {
    if (['review', 'ready', 'check', 'complete'].includes(state.status)) return state;
    const problem = inputProblem(material, state.inputs);
    if (problem) return append({ ...state, status: 'draft', approvals: [], result: null, reason: problem, decisionState: 'pending', analysisState: material.readiness === 'blocked' ? 'blocked' : 'needs_evidence' }, `Review not prepared. ${problem}`, at);
    return append({ ...state, status: 'review', binding: liveBinding(), roles: rolesFor(material), approvals: [], result: null, receipt: null, reason: null, analysisState: 'ready', decisionState: 'pending', executionState: 'not_requested' }, 'Review prepared for the proposed quantity and costs.', at);
  }

  if (command.type === 'approve') {
    if (state.status !== 'review' || !equalBinding(state.binding, liveBinding())) return failed('Prepare the current material for review before approving.');
    const problem = inputProblem(material, state.inputs);
    if (problem) return failed(problem);
    const role = state.roles[state.approvals.length];
    if (!role) return state;
    const approvals = [...state.approvals, role];
    const ready = approvals.length === state.roles.length;
    return append({ ...state, approvals, status: ready ? 'ready' : 'review', decisionState: ready ? 'approved' : 'pending', reason: null }, `${role} review recorded.`, at);
  }

  if (command.type === 'decline') {
    if (!['review', 'ready'].includes(state.status)) return failed('Prepare a review before recording a decision.');
    const reason = command.reason.trim().slice(0, 400);
    if (!reason) return failed('Add a reason to decline this proposal.');
    return append({ ...state, status: 'declined', decisionState: 'rejected', reason, result: null }, `Proposal declined. ${reason}`, at);
  }

  if (command.type === 'execute') {
    if (state.status === 'check' || state.status === 'complete') return state;
    if (state.status !== 'ready' || state.decisionState !== 'approved' || state.approvals.join('|') !== rolesFor(material).join('|') || !equalBinding(state.binding, liveBinding())) return failed('Every reviewer must approve the current proposal before the local action.');
    const problem = inputProblem(material, state.inputs);
    if (problem) return failed(problem);
    const idempotencyKey = operationKey(state.binding);
    const existing = state.receipts.find((receipt) => receipt.idempotencyKey === idempotencyKey);
    if (existing) return append({ ...state, status: 'check', receipt: existing, reason: 'Existing action receipt reused.', executionState: 'simulated' }, 'Existing local action reused; no second operation created.', at);
    const after = draftFor(material, state.inputs.quantity);
    const receipt: SimulatedReceipt = {
      label: SIMULATION_LABEL, reference: `SIM-${zone}-${material.id}-${state.receipts.length + 1}`, idempotencyKey, binding: { ...state.binding },
      before: draftFor(material, 0), after, readback: { ...after }, reconciliation: 'pending', createdAt: at,
    };
    return append({ ...state, status: 'check', receipt, receipts: [...state.receipts, receipt], executionState: 'simulated', result: null, reason: null }, SIMULATION_LABEL, at);
  }

  if (command.type === 'check') {
    if (state.status === 'complete') return state;
    if (state.status !== 'check' || !state.receipt || !equalBinding(state.binding, liveBinding()) || operationKey(state.receipt.binding) !== operationKey(state.binding)) return failed('Run the approved local action before checking its result.');
    if (JSON.stringify(state.receipt.after) !== JSON.stringify(state.receipt.readback) || JSON.stringify(state.receipt.after) !== JSON.stringify(draftFor(material, state.inputs.quantity))) return append({ ...state, status: 'failed', reason: 'The draft and readback do not match.', result: null }, 'Readback reconciliation failed.', at);
    const benefit = getBenefit(effectiveMaterial(material, state.inputs));
    const receipt = { ...state.receipt, reconciliation: 'matched' as const };
    return append({ ...state, status: 'complete', receipt, result: { grossCents: benefit.grossCents, costsCents: benefit.costsCents, netCents: benefit.netCents, reference: receipt.reference }, reason: null }, 'Local readback matched the draft. Outcome remains an estimate.', at);
  }
  return state;
}

export function encodeWorkflow(store: WorkflowStore): string {
  const entries = Object.entries(store).map(([key, progress]) => ({ zone: key.startsWith('SA:') ? 'SA' as const : 'EU' as const, id: key.slice(3), progress }));
  const encoded = JSON.stringify({ version: 1, entries });
  if (encoded.length > MAX_STORAGE_LENGTH) throw new Error('Demo session storage limit reached.');
  return encoded;
}

export function decodeWorkflow(raw: string | null, lookup: (id: string, zone: Zone) => Material | undefined): WorkflowStore {
  if (!raw) return {};
  if (raw.length > MAX_STORAGE_LENGTH) throw new Error('Stored demo session is too large.');
  const parsed = storeSchema.parse(JSON.parse(raw));
  const output: Record<string, CaseProgress> = {};
  for (const entry of parsed.entries) {
    const key = caseKey(entry.zone, entry.id), base = lookup(entry.id, entry.zone), state = entry.progress;
    if (!base || output[key] || state.binding.caseId !== key || state.inputs.quantity !== state.binding.quantity || state.inputs.costsCents !== state.binding.costsCents || state.roles.join('|') !== rolesFor(base).join('|') || state.approvals.some((role, index) => role !== state.roles[index])) throw new Error('Stored demo case is invalid.');
    if (!validateMaterialInputs(base, state.inputs).success) throw new Error('Stored demo inputs exceed the source quantity or supported calculation limits.');
    const bindings = [state.binding, ...state.events.map(event => event.binding), ...state.receipts.map(receipt => receipt.binding), ...(state.receipt ? [state.receipt.binding] : [])];
    if (bindings.some(binding => !validateMaterialInputs(base, { quantity: binding.quantity, costsCents: binding.costsCents }).success)) throw new Error('Stored demo binding inputs exceed the source quantity or supported calculation limits.');
    if (state.events.some((event, index) => event.id !== `${key}:${index + 1}` || event.binding.caseId !== key || !Number.isFinite(Date.parse(event.at)))) throw new Error('Stored demo history is invalid.');
    if (state.receipts.some((receipt) => receipt.binding.caseId !== key || receipt.idempotencyKey !== operationKey(receipt.binding))) throw new Error('Stored demo receipt is invalid.');
    if (['ready', 'check', 'complete'].includes(state.status) && (state.approvals.length !== state.roles.length || state.decisionState !== 'approved')) throw new Error('Stored demo approvals are incomplete.');
    if (['check', 'complete'].includes(state.status) && (!state.receipt || !state.receipts.some((receipt) => receipt.idempotencyKey === state.receipt?.idempotencyKey) || state.executionState !== 'simulated')) throw new Error('Stored demo action is incomplete.');
    if (state.status === 'complete' && equalBinding(state.binding, bindCase(base, entry.zone, state.inputs, state.binding.revision))) {
      const benefit = getBenefit(effectiveMaterial(base, state.inputs));
      if (!state.result || state.result.grossCents !== benefit.grossCents || state.result.costsCents !== benefit.costsCents || state.result.netCents !== benefit.netCents || state.receipt?.reconciliation !== 'matched') throw new Error('Stored demo result does not reconcile.');
    }
    output[key] = state;
  }
  return freezeWorkflow(output);
}
