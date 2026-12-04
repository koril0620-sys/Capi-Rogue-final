// 시장 규모와 단골 고객
// 1) 시장 확대: 경쟁자가 늘면 광고·유통이 늘어 시장 전체 수요도 커진다.
//    라이벌이 한 명 늘 때마다 총수요가 MARKET_EXPANSION_PER_RIVAL만큼 커진다.
//    파이는 커지지만 나눠 먹는 사람도 늘어서 내 몫은 여전히 줄어든다.
// 2) 단골 고객: 라이벌이 2명 이상 붙으면, 지난달 내 고객 중 일부는 새 경쟁자로 옮기지 않고 남는다.
//    품질과 브랜드가 좋을수록 많이 남고, 가격(마진율)을 10% 넘게 올리면 절반이 떠난다.
//    라이벌 1명일 때도 켜면 전체 난이도가 크게 내려가서(시뮬 Guardian 클리어 52%→70%) 2명 이상에서만 적용한다.
// 수치 근거: npm run sim, 1000판. 라이벌 2명 구간 적자율 51~60% → 28~35%(1명 구간 23~29%와 비슷).

export const MARKET_EXPANSION_PER_RIVAL = 0.4
export const LOYAL_BASE_RATE = 0.3
export const LOYAL_MAX_SHARE = 0.3
export const LOYAL_PRICE_TOLERANCE = 0.1
export const LOYAL_MIN_RIVALS = 2

export function getMarketExpansion(rivalCount) {
  return 1 + MARKET_EXPANSION_PER_RIVAL * Math.max((rivalCount || 1) - 1, 0)
}

export function getLoyaltyFactor(quality = 8, brand = 2) {
  const factor = (quality / 8 + brand / 2) / 2
  return Math.min(Math.max(factor, 0.5), 1.2)
}

// prevShare: 지난달 내 점유율, markup/lastMarkup: 이번 달·지난달 판매가 ÷ 원가
export function getLoyalShare({ rivalCount = 1, prevShare = 0, quality, brand, markup, lastMarkup }) {
  if (!(prevShare > 0) || rivalCount < LOYAL_MIN_RIVALS) return 0
  let factor = getLoyaltyFactor(quality, brand)
  if (lastMarkup > 0 && markup > lastMarkup * (1 + LOYAL_PRICE_TOLERANCE)) factor *= 0.5
  return Math.min(LOYAL_BASE_RATE * prevShare * factor, LOYAL_MAX_SHARE)
}

// 단골 몫을 먼저 떼고, 남은 시장을 기존 점유율대로 나눈다.
export function applyLoyalShare(share, loyalShare) {
  return loyalShare + (1 - loyalShare) * share
}
