export const CATEGORY_ORDER = [
  'front',
  'back',
  'overall',
  'net_overall',
  'teams',
  'quota',
  'greenie_1',
  'greenie_2',
  'greenie_3',
  'greenie_4'
]

export const GREENIE_CATEGORIES = CATEGORY_ORDER.filter((category) => category.startsWith('greenie_'))

const LABELS = {
  front: 'Front 9',
  back: 'Back 9',
  overall: 'Overall',
  net_overall: 'Net Score',
  teams: 'Teams',
  quota: 'Quota',
  greenie_1: 'Greenie 1',
  greenie_2: 'Greenie 2',
  greenie_3: 'Greenie 3',
  greenie_4: 'Greenie 4'
}

export function getCategoryLabel(category) {
  return LABELS[category] || category
}
