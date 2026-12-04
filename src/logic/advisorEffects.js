// 어드바이저별 버프/너프 수치를 한곳에 모은다.
// 선택 화면 설명(constants/advisors.js)과 같은 숫자를 쓰도록 유지할 것.

export const RAIDER_ATTRACTION_BONUS = 0.03
export const RAIDER_UNDERCUT_MIN = 0.02
export const RAIDER_UNDERCUT_MAX = 0.05
export const GUARDIAN_ORDER_RATE = 0.95
export const GUARDIAN_LOSS_DAMAGE_SKIP = 0.2
export const GAMBLER_EXTERNAL_SCALE = 1.3
export const GAMBLER_GAMBLE_BOOST = 0.2

// Raider: 매력도 +3%, 라이벌보다 싸면 가격 차이에 따라 +2~5% 더
// (수치는 sim/balance.sim.js 시뮬레이션으로 맞춤)
export function applyAdvisorAttraction(playerAttraction, advisorId, playerPrice, rivalPrice) {
  if (advisorId !== 'raider') return playerAttraction

  let multiplier = 1 + RAIDER_ATTRACTION_BONUS
  if (rivalPrice > 0 && playerPrice > 0 && playerPrice < rivalPrice) {
    // 가격이 라이벌보다 30% 이상 싸면 최대치
    const gap = Math.min((rivalPrice - playerPrice) / rivalPrice, 0.3) / 0.3
    multiplier *= 1 + RAIDER_UNDERCUT_MIN + (RAIDER_UNDERCUT_MAX - RAIDER_UNDERCUT_MIN) * gap
  }
  return playerAttraction * multiplier
}

// Guardian: 발주량 -5% (신중한 발주)
export function applyAdvisorOrder(orderAmount, advisorId) {
  if (advisorId !== 'guardian') return orderAmount
  return Math.floor(orderAmount * GUARDIAN_ORDER_RATE)
}

// 적자일 때 잃는 체력. Guardian은 20% 확률로 피해를 막는다.
export function lossHealthDamage(advisorId, roll) {
  if (advisorId === 'guardian' && roll < GUARDIAN_LOSS_DAMAGE_SKIP) return 0
  return 1
}

// 이벤트로 체력을 잃을 때 Guardian은 1 덜 잃는다.
export function adjustEventHealthChange(healthChange, advisorId) {
  if (advisorId !== 'guardian' || !healthChange || healthChange >= 0) return healthChange
  return Math.min(healthChange + 1, 0)
}

// Gambler: 외부 이벤트 효과 ×1.3 (좋은 효과도 나쁜 효과도 커진다)
export function scaleExternalEffect(effect, advisorId) {
  if (advisorId !== 'gambler' || !effect) return effect
  const scaled = { ...effect }
  if (typeof effect.demandMultiplier === 'number') {
    scaled.demandMultiplier = round3(1 + (effect.demandMultiplier - 1) * GAMBLER_EXTERNAL_SCALE)
  }
  if (typeof effect.costMultiplier === 'number') {
    scaled.costMultiplier = round3(1 + (effect.costMultiplier - 1) * GAMBLER_EXTERNAL_SCALE)
  }
  if (typeof effect.interestRateChange === 'number') {
    scaled.interestRateChange = round3(effect.interestRateChange * GAMBLER_EXTERNAL_SCALE)
  }
  return scaled
}

function round3(value) {
  return Math.round(value * 1000) / 1000
}
