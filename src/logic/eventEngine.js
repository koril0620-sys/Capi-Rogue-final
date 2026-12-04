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

export function resolveChoice(choice, gameState, advisorId) {
  let outcomes = choice.outcome

  if (advisorId === 'gambler') {
    if (choice.type === 'GAMBLE') outcomes = boostProb(outcomes, GAMBLER_GAMBLE_BOOST)
    if (choice.type === 'ABSURD') outcomes = boostFirst(outcomes, GAMBLER_GAMBLE_BOOST)
  }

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

// 선택지 결과 + 어드바이저 보정(Guardian 이벤트 피해 -1, 조건부 체력 회복)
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
  return { outcome, isSuccess }
}

// 이벤트 결과를 게임 상태 변경분으로 바꾼다.
export function applyEventOutcome(gameState, outcome) {
  const updates = {}

  if (outcome.capitalChange) {
    const delta = resolveCashAmount(outcome.capitalChange, gameState.capital)
    updates.capital = gameState.capital + delta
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

function boostProb(outcomes, boost) {
  if (!Array.isArray(outcomes)) return outcomes
  return outcomes.map((outcome, index) => ({
    ...outcome,
    prob: index === 0 ? Math.min(outcome.prob + boost, 0.95) : outcome.prob,
  }))
}

function boostFirst(outcomes, boost) {
  if (!Array.isArray(outcomes)) return outcomes
  return outcomes.map((outcome, index) => ({
    ...outcome,
    prob: index === 0
      ? Math.min(outcome.prob + boost, 0.95)
      : Math.max(outcome.prob - boost / (outcomes.length - 1), 0.05),
  }))
}

export function getNextEvent() {
  return null
}
