import type { Material } from './domain';
import { getBenefit } from './data';

/** One material/action is counted once. Stock valuations and recovery proceeds
 * stay outside purchase savings; missing costs never become a zero-cost quote. */
export function summarizeOpportunities(materials: readonly Material[]) {
  let savingsCents=0,grossPurchaseCents=0,recoveryCents=0,stockToMoveCents=0,missingCosts=0,eligibleCount=0;
  const seen=new Set<string>();
  for(const material of materials){
    if(seen.has(material.id)||material.readiness==='blocked')continue;
    seen.add(material.id);eligibleCount++;
    const effect=getBenefit(material);
    if(effect.measure==='Purchase avoidance'){
      grossPurchaseCents+=effect.grossCents;
      if(effect.netCents===null)missingCosts++;else savingsCents+=effect.netCents;
    }else if(effect.measure==='Recovery estimate'){
      if(effect.netCents===null)missingCosts++;else recoveryCents+=effect.netCents;
    }else stockToMoveCents+=effect.grossCents;
  }
  return {savingsCents,grossPurchaseCents,recoveryCents,stockToMoveCents,missingCosts,eligibleCount};
}
