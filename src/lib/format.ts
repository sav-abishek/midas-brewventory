export function money(cents: number, compact = false): string {
  return new Intl.NumberFormat('en-US', { style:'currency', currency:'USD', minimumFractionDigits: compact ? 0 : 2, maximumFractionDigits: compact ? 1 : 2, ...(compact ? { notation:'compact' as const } : {}) }).format(cents / 100);
}
export function number(value: number): string { return new Intl.NumberFormat('en-US', {maximumFractionDigits:2}).format(value); }
const countableUnits = new Set(['bottle', 'carton', 'case', 'crown', 'kit', 'label', 'motor', 'pallet', 'pump', 'set']);

export function unitLabel(unit: string, value: number): string {
  return Math.abs(value) !== 1 && countableUnits.has(unit) ? unit + 's' : unit;
}

export function formatQuantity(value: number, unit: string): string {
  return `${number(value)} ${unitLabel(unit, value)}`;
}

export function cx(...classes: (string | false | null | undefined)[]): string { return classes.filter(Boolean).join(' '); }
