export type CategoryKey = 'raw' | 'packaging' | 'spares' | 'finished';
export type CategoryScope = CategoryKey | 'all';
export type Scenario = 'normal' | 'risk' | 'action';
export type StoryLayout = 'flow' | 'editorial' | 'network';
export type ActionKey = 'buy-less' | 'move' | 'recover';
export type Zone = 'EU' | 'SA';
export interface MaterialInputs { quantity: number; costsCents: number | null; }
export interface SpendPoint { day: number; period: string; actualCents: number | null; budgetCents: number; projectedCents: number | null; }
export interface CategorySignalPoint { label: string; actual: number; forecast: number; }
export interface CategorySignals { title: string; subtitle: string; unit: string; points: readonly CategorySignalPoint[]; outlook?: readonly { label: string; forecast: number }[]; keyMessage: string; }
export interface Category { key: CategoryKey; name: string; stockCents: number; normalReceiptsCents: number; riskReceiptsCents: number; consumptionCents: number; }
export interface Material {
  id: string; code: string; name: string; category: CategoryKey; plant: string; sourcePlant: string | null;
  action: ActionKey; stage: string; unit: string; stockQuantity: number; requiredQuantity: number; proposedQuantity: number;
  unitPriceCents: number; costsCents: number | null; bookValueCents: number; ageDays: number; coverDays: number | null;
  issue: string; recommendation: string; readiness: 'ready' | 'review' | 'blocked'; evidence: readonly string[]; blockers: readonly string[];
  avoidsPurchase: boolean;
  protectedQuantity?: number; remainingLifeDays?: number; formatCompatibility?: string; procurementException?: string;
}
export interface TrendPoint { day: number; historicalCents: number | null; baselineCents: number | null; proposedCents: number | null; }
export interface AgeBucket { label: string; valueCents: number; review: boolean; }
export interface ScenarioSnapshot { openingCents: number; receiptsCents: number; consumptionCents: number; closingCents: number; avoidedReceiptsCents: number; series: readonly TrendPoint[]; ageBuckets: readonly AgeBucket[]; }
export interface Benefit { grossCents: number; costsCents: number | null; netCents: number | null; measure: 'Purchase avoidance' | 'Stock to redeploy' | 'Recovery estimate'; }
export interface MaterialFilter { category: CategoryScope; action?: ActionKey | 'all'; query?: string; plant?: string; zone?: Zone; stage?: string; }
