import type { CategoryScope, Material } from './domain.ts';

interface ReviewCheck {
  title: string;
  question: string;
}

/** Questions written for these fictional material cases. */
export function getReviewChecks(material: Material): readonly ReviewCheck[] {
  if (material.action === 'recover') {
    return [
      { title: 'Possible use', question: 'Could another team use this lot before it goes to recovery?' },
      { title: 'Recovery estimate', question: 'What would the lot bring in after collection and handling costs?' },
    ];
  }

  const checks: ReviewCheck[] = [];
  if (material.action === 'move') {
    checks.push({
      title: 'Stock at the source',
      question: 'How much can the source send after keeping enough stock for its own work?',
    });
    checks.push({
      title: 'Need at the destination',
      question: 'Can the receiving plant use this quantity in time, in its current condition?',
    });
  }
  if (material.avoidsPurchase) {
    checks.push({
      title: 'Planned purchase',
      question: 'How many units could the buyer remove from the planned purchase if this stock is used?',
    });
  }
  return checks;
}

export function getCategoryReviewCheck(category: CategoryScope): string {
  switch (category) {
    case 'spares': return 'Check that the part fits the equipment and that the source has enough spares for maintenance.';
    case 'raw': return 'Check the batch condition and whether production can use it within its shelf life.';
    case 'packaging': return 'Check that the size and artwork fit the receiving line and its planned run.';
    case 'finished': return 'Compare the dispatch date and remaining shelf life with demand at the destination.';
    default: return 'Check what stock is available, who needs it and when they can use it.';
  }
}

export function getEmptyInsight(category: CategoryScope): string {
  return `No available action matches this view. ${getCategoryReviewCheck(category)} Adjust the filters to review a material.`;
}
