import { getCurrentTier } from '../constants/productTiers'

// 난이도 곡선
// 티어와 라이벌이 바뀌는 층에서만 갑자기 어려워지고(11~30층), 그 사이(31~70층)는 자본이 쌓여 너무 쉬웠다.
// 10층 구간마다 고정비 배율을 정해, 구간 적자율이 1층에서 120층까지 완만하게 오르도록 맞춘다.
// 배율은 구간 중앙(5, 15, …, 115층) 기준이고 그 사이는 선형 보간해 경계에서 갑자기 바뀌지 않는다.
// 값은 시뮬레이터(npm run sim, 구간별 curve 지표)로 4명 평균 적자율이 11%→52% 직선이 되도록 반복 보정했다.
export const PRESSURE_BY_BAND = [0.89,  0.64,  0.96,  1.33,  1.11,  1.76,  1.21,  1.01,  0.94,  1.16,  0.81,  0.88]

export function getPressure(floor = 1) {
  const x = (Math.min(Math.max(floor, 1), 120) - 5) / 10
  const i = Math.min(Math.max(Math.floor(x), 0), PRESSURE_BY_BAND.length - 2)
  const t = Math.min(Math.max(x - i, 0), 1)
  return PRESSURE_BY_BAND[i] + (PRESSURE_BY_BAND[i + 1] - PRESSURE_BY_BAND[i]) * t
}

export function getOperatingCost(floor = 1) {
  return Math.round(getCurrentTier(floor).operatingCost * getPressure(floor))
}
