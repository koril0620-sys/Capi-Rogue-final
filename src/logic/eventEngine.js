import { random } from './rng'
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
    if (choice.type === 'GAMBLE') outcomes = boostProb(outcomes, 0.15)
    if (choice.type === 'ABSURD') outcomes = boostFirst(outcomes, 0.15)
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
