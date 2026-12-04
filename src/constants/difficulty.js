export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: '쉬움',
    description: '자본 700만원, 체력 +2, 라이벌 자본 80%',
    startCapital: 7000000,
    healthBonus: 2,
    rivalCapitalMultiplier: 0.8,
    metaPointMultiplier: 0.5,
  },
  normal: {
    id: 'normal',
    label: '보통',
    description: '기본 규칙',
    startCapital: 5000000,
    healthBonus: 0,
    rivalCapitalMultiplier: 1,
    metaPointMultiplier: 1,
  },
  hard: {
    id: 'hard',
    label: '어려움',
    description: '자본 400만원, 체력 -2, 라이벌 자본 130%',
    startCapital: 4000000,
    healthBonus: -2,
    rivalCapitalMultiplier: 1.3,
    metaPointMultiplier: 1.5,
  },
}

export function getDifficulty(id) {
  return DIFFICULTIES[id] || DIFFICULTIES.normal
}
