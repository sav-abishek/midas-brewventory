import type { CategoryScope, Material, Zone } from './domain.ts';
import { getBenefit, getMaterials } from './data.ts';
import { formatQuantity } from './format.ts';
import { getInventoryHistory } from './inventory-history.ts';
import { getInterventionSimulation } from './intervention-simulation.ts';
import { getCategoryReviewCheck, getReviewChecks } from './policy-insights.ts';

export interface InvestigationContext {
  zone: Zone; category: CategoryScope; materials: readonly Material[];
  materialId?: string; previousTopic?: string;
}
export interface InvestigationAnswer {
  title: string; body: string; bullets: string[]; sources: string[];
  materialIds: string[]; topic: string;
}

const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(cents / 100);
const count = (value: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
const validTopics = ['pressure', 'outliers', 'writeoffs', 'forecast', 'savings', 'opportunities', 'protection', 'policy'];
function response(topic: string, title: string, body: string, bullets: string[] = [], sources: string[] = [], materialIds: string[] = []): InvestigationAnswer {
  return { topic, title, body, bullets, sources, materialIds };
}

function namedMaterial(question: string, materials: readonly Material[]): Material | undefined {
  const text = question.replace(/[^a-z0-9-]+/g, ' ');
  return materials.map((material) => {
    const exact = [material.id, material.code, material.name].some((value) => text.includes(value.toLowerCase().replace(/[^a-z0-9-]+/g, ' ')));
    const words = material.name.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 4 && !['case', 'cases', 'stock', 'goods', 'finished', 'pack', 'line'].includes(word));
    const score = exact ? 100 : words.filter((word) => text.split(' ').includes(word)).length;
    return { material, score };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score || a.material.id.localeCompare(b.material.id))[0]?.material;
}

/** Local deterministic investigation. Reads only the supplied current inputs and
 * named demonstration ledgers; never invokes a model, external system or action. */
export function answerInvestigation(question: string, context: InvestigationContext): InvestigationAnswer {
  const q = question.trim().toLowerCase().slice(0, 1200);
  const allowed = new Set(getMaterials(context.zone).map((material) => material.id));
  const seen = new Set<string>();
  const rows = context.materials.filter((material) => {
    if (!allowed.has(material.id) || seen.has(material.id) || (context.category !== 'all' && material.category !== context.category)) return false;
    seen.add(material.id); return true;
  });
  const named = namedMaterial(q, rows);
  const material = named ?? rows.find((item) => item.id === context.materialId) ?? (rows.length === 1 ? rows[0] : undefined);
  const ids = material ? [material.id] : [];
  const fixture = `${context.zone} current material inputs`;
  if (/\b(approve|execute|submit|confirm action|post to sap|cancel the|place the|release the|delete)\b/.test(q)) {
    return response('action', 'Continue through the review pack', 'I can explain the evidence and calculations, but cannot approve or execute an action.', ['Open the material, prepare its review pack, and follow the required role decisions.', 'Changing quantities or costs requires a fresh review.'], [fixture, 'Version-bound review workflow'], ids);
  }
  if ((context.zone === 'EU' && /\bsouth africa\b|\bsa-/.test(q)) || (context.zone === 'SA' && /\beurope\b|\beu-/.test(q))) {
    return response('scope', 'Switch the zone to investigate that case', `This investigation uses only the current ${context.zone} view. Zone balances and material cases are kept separate.`, [], [fixture]);
  }
  let topic = '';
  if (/\b(write.?offs?|scrap|lag|disposal)\b/.test(q)) topic = 'writeoffs';
  else if (/forecast|future|post.?sep|after september|no.?action|with.?action|intervention|90.?day/.test(q)) topic = 'forecast';
  else if (/polic|approval|rule|checks? before|review (?:checks|questions)/.test(q)) topic = 'policy';
  else if (/outlier|spike|unusual/.test(q)) topic = 'outliers';
  else if (/saving|\bnet\b|\bcost|benefit|price|calculation|how much/.test(q)) topic = 'savings';
  else if (/protect|reserve|safety|available/.test(q)) topic = 'protection';
  else if (/pressure|range|median|above|below|stock level|inventory level/.test(q)) topic = 'pressure';
  else if (/opportun|eligible|recommend|review|material/.test(q) || named && q.length > 0) topic = 'opportunities';
  if (/^(why|how much|show (?:the )?calculation|how|explain)(?:\?|\s*)$/.test(q) && validTopics.includes(context.previousTopic ?? '')) topic = context.previousTopic ?? topic;
  if (!topic) return response('unsupported', 'Choose an investigation', 'I can explain stock levels, unusual months, write-offs, the 90-day forecast, material costs and review questions in this demo.', ['Try “Why is stock above range?”, “Show the forecast”, or “What is the motor’s net benefit?”'], [fixture]);

  if (['pressure', 'outliers', 'writeoffs'].includes(topic)) {
    const history = getInventoryHistory(context.category, context.zone);
    const latest = history.months.at(-1);
    if (!latest) return response(topic, 'History unavailable', 'No stock-history points are available for this view.');
    const sources = [`${context.zone} ${context.category} stock-history ledger`, history.sourceId];
    if (topic === 'outliers') {
      const exceptions = history.months.filter((month) => month.position !== 'within');
      return response(topic, 'Months outside the reference range', `${exceptions.length} of ${history.months.length} monthly points sit outside the authored reference range. This is a review signal, not an obsolescence decision.`, exceptions.slice(-3).map((month) => `${month.label}: ${money(month.stockCents)}, ${month.position} range by ${money(Math.abs(month.differenceCents))}.`), sources);
    }
    if (topic === 'writeoffs') {
      const candidate = history.months.map((month, index) => ({ month, index })).filter(({ month }) => month.position === 'above').find(({ index }) => history.months.slice(index + 1, index + 4).some((month) => month.writeOffCents > 0));
      if (!candidate) return response(topic, 'No linked timing pattern in this window', 'No above-range month is followed by a recorded write-off within the next three monthly points. Future write-offs are not inferred.', [], sources);
      const following = history.months.slice(candidate.index + 1, candidate.index + 4).filter((month) => month.writeOffCents > 0);
      return response(topic, 'Write-offs followed stock pressure', `After ${candidate.month.label}, the next three monthly points contain ${money(following.reduce((sum, month) => sum + month.writeOffCents, 0))} of stock write-offs. Timing alone does not establish that the receipt caused the loss.`, following.slice(0, 2).map((month) => `${month.label}: ${money(month.writeOffCents)} stock-value reduction.`), sources);
    }
    const sorted = history.months.map((month) => month.stockCents).sort((a, b) => a - b);
    const median = Math.floor(((sorted[5] ?? 0) + (sorted[6] ?? 0)) / 2);
    return response(topic, `${latest.label} stock position`, `Stock is ${money(latest.stockCents)}, ${latest.position === 'within' ? 'within' : latest.position} the ${money(latest.lowerCents)}–${money(latest.upperCents)} reference range.`, [`12-month median: ${money(median)}.`, `Latest receipts ${money(latest.receiptsCents)}; use ${money(latest.consumptionCents)}; write-offs ${money(latest.writeOffCents)}.`, 'Internal transfers net to zero; invoices do not add stock again.'], sources);
  }
  if (topic === 'forecast') {
    const simulation = getInterventionSimulation(context.category, context.zone);
    return response(topic, 'Two paths after September', `Both paths start at ${money(simulation.openingCents)}. Day-90 stock is ${money(simulation.noActionClosingCents)} without intervention and ${money(simulation.withActionClosingCents)} with it.`, [`Later receipts prevented: ${money(simulation.preventedReceiptsCents)}; planned use: ${money(simulation.consumptionCents)}.`, 'The first receipt stays. Later reductions occur on days 40 and 70.', 'This illustrative schedule is separate from material-case totals and financial savings.'], [`${context.zone} ${context.category} intervention receipt/use ledgers`, 'September stock-history anchor']);
  }
  if (topic === 'policy') {
    const sources = [fixture, 'Fictional demo review questions'];
    if (!material) {
      return response(topic, 'Choose a material to review', getCategoryReviewCheck(context.category), ['Open a material to see questions for its proposed action.'], sources);
    }
    return response(
      topic,
      `Checks for ${material.name}`,
      getCategoryReviewCheck(material.category),
      getReviewChecks(material).map((check) => check.question),
      sources,
      ids,
    );
  }
  if (topic === 'savings') {
    if (material) {
      const benefit = getBenefit(material);
      if (material.readiness === 'blocked') return response(topic, 'This action is blocked', 'No purchase-avoidance amount is included for protected or blocked stock.', [material.blockers[0] ?? 'Resolve the stock-release evidence first.'], [fixture], ids);
      return response(topic, `${material.name}: ${benefit.measure.toLowerCase()}`, `${formatQuantity(material.proposedQuantity, material.unit)} × ${money(material.unitPriceCents)} = ${money(benefit.grossCents)} gross.`, [material.costsCents === null ? 'Costs are unknown; net value is not evaluated.' : `Incremental costs: ${money(material.costsCents)}.`, benefit.netCents === null ? benefit.measure === 'Stock to redeploy' ? 'Stock valuation is not a net financial benefit.' : 'No zero-cost assumption is made.' : `Estimated net: ${money(benefit.netCents)}.`, 'Purchase avoidance, recovery and stock value stay separate.'], [fixture, 'getBenefit: quantity × unit price − known costs'], ids);
    }
    const purchase = rows.filter((item) => item.avoidsPurchase && item.readiness !== 'blocked');
    const values = purchase.map(getBenefit), missing = values.filter((item) => item.netCents === null).length;
    return response(topic, 'Purchase opportunities in this view', `${purchase.length} distinct cases total ${money(values.reduce((sum, item) => sum + item.grossCents, 0))} gross purchase avoidance.`, [missing ? `${missing} case(s) lack costs; a complete net total is unavailable.` : `Estimated net after known costs: ${money(values.reduce((sum, item) => sum + (item.netCents ?? 0), 0))}.`, 'Recovery proceeds and stock valuations are excluded. Finance recognition is unavailable.'], [fixture, 'Deduplicated getBenefit calculations'], purchase.map((item) => item.id));
  }
  if (material) {
    const protectedQuantity = material.protectedQuantity ?? 0;
    return response(topic, material.name, `${formatQuantity(Math.max(0, material.stockQuantity - protectedQuantity), material.unit)} available after protecting ${count(protectedQuantity)}. Current proposed quantity: ${count(material.proposedQuantity)}.`, [material.readiness === 'blocked' ? material.blockers[0] ?? 'Stock release is blocked.' : `Receiving requirement: ${formatQuantity(material.requiredQuantity, material.unit)}.`, getCategoryReviewCheck(material.category), material.category === 'finished' ? 'Finished-goods moves do not cancel purchases.' : 'Prepare the review pack before any action decision.'], [fixture, 'Stock protection and current quantity inputs'], ids);
  }
  const eligible = rows.filter((item) => item.readiness !== 'blocked' && item.proposedQuantity > 0).sort((a, b) => (getBenefit(b).netCents ?? -Infinity) - (getBenefit(a).netCents ?? -Infinity) || a.id.localeCompare(b.id)).slice(0, 3);
  return response(topic, 'Materials to review', eligible.length ? 'Start with these available candidates; each still needs its required checks.' : 'No available candidate matches the current view.', eligible.map((item) => `${item.name}: ${formatQuantity(item.proposedQuantity, item.unit)}; ${item.readiness === 'ready' ? 'ready for review' : 'open checks'}.`), [fixture], eligible.map((item) => item.id));
}
