import { random } from './rng'
import { eventHealthRecovery } from './healthEngine'
import { adjustEventHealthChange, GAMBLER_GAMBLE_BOOST } from './advisorEffects'
import { EXTERNAL_EVENTS as BASE_EXTERNAL_EVENTS } from '../constants/events/external'
import { EXTERNAL_EVENTS_EXTRA } from '../constants/events/externalExtra'
import { INTERNAL_EVENTS as BASE_INTERNAL_EVENTS, CASH_CONSTANTS } from '../constants/events/internal'
import { INTERNAL_EVENTS_EXTRA } from '../constants/events/internalExtra'
import { RIVAL_EVENTS } from '../constants/events/rival'
import { FIXED_EVENT_FLOORS } from '../constants/economy'

export const EXTERNAL_EVENTS = [...BASE_EXTERNAL_EVENTS, ...EXTERNAL_EVENTS_EXTRA]
export const INTERNAL_EVENTS = [...BASE_INTERNAL_EVENTS, ...INTERNAL_EVENTS_EXTRA]

export function getInternalEventById(id) {
  return INTERNAL_EVENTS.find(event => event.id === id) || null
}

// 지금 국면과 층수에서 무작위로 나올 수 있는 내부 이벤트
export function getEligibleInternalEvents(gameState = {}) {
  const phase = gameState.econPhase
  const floor = gameState.floor || 1
  return INTERNAL_EVENTS.filter(event => {
    if (event.chainOnly) return false
    if (event.minFloor && floor < event.minFloor) return false
    if (event.phases && phase && !event.phases.includes(phase)) return false
    return true
  })
}

export function rollExternalEvent(floor) {
  if (FIXED_EVENT_FLOORS.includes(floor)) {
    const forceEvents = EXTERNAL_EVENTS.filter(event => event.effect.forcePhase)
    return forceEvents[Math.floor(random() * forceEvents.length)]
  }

  if (random() > 0.40) return null
  return EXTERNAL_EVENTS[Math.floor(random() * EXTERNAL_EVENTS.length)]
}

export function rollInternalEvent(gameState = {}) {
  // 지난달 선택으로 이어지는 후속 이벤트는 확률과 상관없이 먼저 나온다.
  if (gameState.pendingChainEvent) {
    const chained = getInternalEventById(gameState.pendingChainEvent)
    if (chained) return chained
  }

  if (random() > 0.60) return null
  const eligible = getEligibleInternalEvents(gameState)
  if (eligible.length === 0) return null
  return eligible[Math.floor(random() * eligible.length)]
}

// Gambler는 내부 이벤트가 나올 때 카드 2장 중에서 고른다.
export function rollInternalEventOptions(gameState = {}) {
  const first = rollInternalEvent(gameState)
  if (!first) return null
  if (gameState.selectedAdvisor !== 'gambler' || gameState.pendingChainEvent) return [first]

  const others = getEligibleInternalEvents(gameState).filter(event => event.id !== first.id)
  if (others.length === 0) return [first]
  return [first, others[Math.floor(random() * others.length)]]
}

export function rollRivalEvent(currentRivalTier) {
  if (random() > 0.30) return null

  const tierOrder = ['ENTRY', 'MID', 'SENIOR', 'CHAMPION', 'BOSS']
  const tierIndex = tierOrder.indexOf(currentRivalTier)

  const eligible = RIVAL_EVENTS.filter(event => {
    const minIndex = tierOrder.indexOf(event.minRivalTier)
    return minIndex <= tierIndex
  })

  if (eligible.length === 0) return null
  return eligible[Math.floor(random() * eligible.length)]
}

// 어드바이저 보정이 들어간 결과 목록 (확률 합이 1이 되게 정리)
export function getChoiceOutcomes(choice, advisorId) {
  let outcomes = choice.outcome
  if (!Array.isArray(outcomes)) return outcomes

  if (advisorId === 'gambler') {
    if (choice.type === 'GAMBLE') outcomes = boostProb(outcomes, GAMBLER_GAMBLE_BOOST)
    if (choice.type === 'ABSURD') outcomes = boostFirst(outcomes, GAMBLER_GAMBLE_BOOST)
  }

  const total = outcomes.reduce((sum, outcome) => sum + outcome.prob, 0)
  return outcomes.map(outcome => ({ ...outcome, prob: outcome.prob / total }))
}

export function resolveChoice(choice, gameState, advisorId) {
  const outcomes = getChoiceOutcomes(choice, advisorId)

  if (Array.isArray(outcomes)) {
    const roll = random()
    let cumulative = 0

    for (const outcome of outcomes) {
      cumulative += outcome.prob
      if (roll < cumulative) return outcome.result
    }

    return outcomes[outcomes.length - 1].result
  }

  return outcomes
}

export const GAMBLE_COMBO_STEP = 0.25
export const GAMBLE_COMBO_MAX = 2
export const GAMBLE_COMBO_HEAL_FROM = 3

// 도박/말도안됨 연속 성공 콤보: 이전 연속 성공 수만큼 자본 이득 배율이 오른다.
export function getGambleComboMultiplier(streak) {
  return Math.min(1 + GAMBLE_COMBO_STEP * Math.max(streak || 0, 0), GAMBLE_COMBO_MAX)
}

// 선택지 결과 + 어드바이저 보정(Guardian 이벤트 피해 -1, 조건부 체력 회복) + 도박 콤보
export function resolveEventChoice(choice, gameState, advisorId) {
  const rawOutcome = resolveChoice(choice, gameState, advisorId)
  const isSuccess = (typeof rawOutcome.capitalChange === 'string' && rawOutcome.capitalChange.startsWith('+')) ||
    (!rawOutcome.capitalChange && !rawOutcome.healthChange)
  const isJackpot = choice.type === 'ABSURD' && rawOutcome === choice.outcome?.[0]?.result
  const recovery = eventHealthRecovery(
    choice.type,
    isJackpot ? 'jackpot' : isSuccess ? 'success' : 'fail',
    advisorId,
  )
  const health = (adjustEventHealthChange(rawOutcome.healthChange, advisorId) || 0) + recovery
  const outcome = { ...rawOutcome }
  if (health) outcome.healthChange = health
  else delete outcome.healthChange

  const isRisky = choice.type === 'GAMBLE' || choice.type === 'ABSURD'
  const prevStreak = gameState.stats?.gambleStreak || 0
  let gambleStreak = prevStreak
  if (isRisky) {
    gambleStreak = isSuccess ? prevStreak + 1 : 0
    const multiplier = getGambleComboMultiplier(prevStreak)
    if (isSuccess && multiplier > 1) {
      outcome.capitalMultiplier = multiplier
      outcome.gambleCombo = gambleStreak
    }
    // 3연속 성공부터는 기세가 올라 체력도 1 회복
    if (isSuccess && gambleStreak >= GAMBLE_COMBO_HEAL_FROM) {
      outcome.healthChange = (outcome.healthChange || 0) + 1
    }
  }

  return { outcome, isSuccess, gambleStreak }
}

// 자본 변화량 (콤보 배율은 이득에만 적용)
export function getOutcomeCapitalDelta(outcome, capital) {
  if (!outcome.capitalChange) return 0
  const delta = resolveCashAmount(outcome.capitalChange, capital)
  if (delta > 0 && outcome.capitalMultiplier) return Math.floor(delta * outcome.capitalMultiplier)
  return delta
}

// 이벤트 결과를 게임 상태 변경분으로 바꾼다.
export function applyEventOutcome(gameState, outcome) {
  const updates = {}

  if (outcome.capitalChange) {
    updates.capital = gameState.capital + getOutcomeCapitalDelta(outcome, gameState.capital)
  }
  if (outcome.healthChange) {
    updates.health = Math.min(
      Math.max((gameState.health || 10) + outcome.healthChange, 0),
      gameState.maxHealth || 10,
    )
  }
  if (outcome.qualityChange) {
    updates.quality = Math.max((gameState.quality || 8) + outcome.qualityChange, 0)
  }
  if (outcome.brandChange) {
    updates.brand = Math.max((gameState.brand || 2) + outcome.brandChange, 0)
  }
  if (outcome.awarenessChange) {
    updates.awareness = Math.min(
      Math.max((gameState.awareness || 10) + outcome.awarenessChange, 0),
      Math.min(100, (gameState.brand || 2) * 2),
    )
  }
  if (outcome.creditChange) {
    updates.creditScore = Math.min(
      Math.max((gameState.creditScore || 70) + outcome.creditChange, 0),
      100,
    )
  }
  if (outcome.orderCapChange) {
    updates.orderCap = Math.max((gameState.orderCap || 1000) + outcome.orderCapChange, 100)
  }
  if (outcome.costReduction) {
    updates.costReductionTotal = Math.min(
      (gameState.costReductionTotal || 0) + outcome.costReduction,
      0.40,
    )
  }

  updates.pendingChainEvent = outcome.chainEventId || null
  return updates
}

export function resolveCashAmount(cashKey, capital) {
  const fn = CASH_CONSTANTS[cashKey]
  return fn ? fn(capital) : 0
}

export function applyExternalEffect(effect, gameState) {
  const newEffects = [...(gameState.activeEffects || [])]
  newEffects.push({ ...effect, remainingTurns: effect.duration || 1 })
  return newEffects
}

export function tickActiveEffects(activeEffects) {
  return activeEffects
    .map(effect => ({ ...effect, remainingTurns: effect.remainingTurns - 1 }))
    .filter(effect => effect.remainingTurns > 0)
}

// 첫 번째(좋은) 결과 확률을 boost만큼 올리고, 나머지는 비율대로 줄인다.
function boostProb(outcomes, boost) {
  if (!Array.isArray(outcomes) || outcomes.length < 2) return outcomes
  const first = Math.min(outcomes[0].prob + boost, 0.95)
  const restTotal = outcomes.slice(1).reduce((sum, outcome) => sum + outcome.prob, 0) || 1
  return outcomes.map((outcome, index) => ({
    ...outcome,
    prob: index === 0 ? first : (outcome.prob / restTotal) * (1 - first),
  }))
}

const boostFirst = boostProb

export function getNextEvent() {
  return null
}
