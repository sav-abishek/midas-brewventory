import assert from 'node:assert/strict';
import test from 'node:test';
import { getMaterials } from '../../src/lib/data.ts';
import { answerInvestigation } from '../../src/lib/investigation.ts';
import type { InvestigationContext } from '../../src/lib/investigation.ts';

const context: InvestigationContext = { zone: 'EU', category: 'all', materials: getMaterials('EU') };
test('named material calculations use current edited inputs', () => {
  const edited = { ...context, materials: context.materials.map((item) => item.id === 'motor-15kw' ? { ...item, proposedQuantity: 10, costsCents: 100_000 } : item) };
  const answer = answerInvestigation('What is the motor net benefit?', edited);
  assert.deepEqual(answer.materialIds, ['motor-15kw']);
  assert.match(answer.body, /10 motors × \$6,000\.00 = \$60,000/);
  assert.match(answer.bullets.join(' '), /\$59,000/);
});
test('unsupported questions and action requests do not claim to act', () => {
  assert.equal(answerInvestigation('What is the weather?', context).topic, 'unsupported');
  const action = answerInvestigation('Approve and execute the motor transfer', context);
  assert.equal(action.topic, 'action'); assert.match(action.body, /cannot approve or execute/);
});
test('unknown costs remain unknown', () => {
  const answer = answerInvestigation('Show repairable-pumps costs', context);
  assert.match(answer.bullets.join(' '), /Costs are unknown; net value is not evaluated/);
  assert.doesNotMatch(answer.bullets.join(' '), /Estimated net:/);
});
test('history, forecast and follow-up topics resolve consistently for all categories', () => {
  for (const category of ['all', 'raw', 'packaging', 'spares', 'finished'] as const) {
    const scoped = { ...context, category };
    assert.equal(answerInvestigation('Why is stock above range?', scoped).topic, 'pressure');
    const forecast = answerInvestigation('Show the forecast', scoped);
    assert.equal(forecast.topic, 'forecast'); assert.match(forecast.body, /Day-90/);
    assert.equal(answerInvestigation('Why?', { ...scoped, previousTopic: 'forecast' }).topic, 'forecast');
  }
});
test('duplicate cases and other-zone IDs do not enter opportunity totals', () => {
  const single = context.materials.find((item) => item.id === 'motor-15kw'); assert.ok(single);
  const answer = answerInvestigation('What are total savings?', { ...context, materials: [single, single, ...getMaterials('SA')] });
  assert.match(answer.body, /\$120,000/); assert.match(answer.bullets.join(' '), /\$113,500/);
  assert.equal(answerInvestigation('Show sa-motor-15kw savings', context).topic, 'scope');
});
test('review questions follow the proposed action and identify their fictional source', () => {
  const move = answerInvestigation('Which policy applies to motor?', context);
  assert.deepEqual(move.sources, ['EU current material inputs', 'Fictional demo review questions']);
  assert.deepEqual(move.materialIds, ['motor-15kw']);
  assert.match(move.bullets.join(' '), /source send/);
  assert.match(move.bullets.join(' '), /buyer remove/);

  const recovery = answerInvestigation('Review questions for repairable-pumps', context);
  assert.match(recovery.bullets.join(' '), /collection and handling costs/);
  assert.doesNotMatch(recovery.bullets.join(' '), /planned purchase/);
});
test('finished goods exclude purchase cancellation', () => {
  const fg = answerInvestigation('Review seasonal-cases', { ...context, category: 'finished' });
  assert.match(fg.bullets.join(' '), /do not cancel purchases/);
});
