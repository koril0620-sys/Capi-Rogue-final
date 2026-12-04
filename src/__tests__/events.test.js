import { describe, expect, it } from 'vitest'
import {
  EXTERNAL_EVENTS,
  INTERNAL_EVENTS,
  getEligibleInternalEvents,
  getInternalEventById,
  resolveCashAmount,
  resolveChoice,
  rollInternalEvent,
} from '../logic/eventEngine'
import { setSeed } from '../logic/rng'

const SUPPORTED_OUTCOME_KEYS = new Set([
  'capitalChange', 'healthChange', 'qualityChange', 'brandChange', 'awarenessChange',
  'creditChange', 'orderCapChange', 'costReduction', 'chainEventId',
])

function allResults(choice) {
  return Array.isArray(choice.outcome)
    ? choice.outcome.map(outcome => outcome.result)
    : [choice.outcome]
}

describe('이벤트 데이터', () => {
  it('이벤트 id가 겹치지 않는다', () => {
    const ids = [...INTERNAL_EVENTS, ...EXTERNAL_EVENTS].map(event => event.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('확률 선택지의 확률 합은 1이다', () => {
    for (const event of INTERNAL_EVENTS) {
      for (const choice of event.choices) {
        if (!Array.isArray(choice.outcome)) continue
        const sum = choice.outcome.reduce((total, outcome) => total + outcome.prob, 0)
        expect(sum, `${event.id}-${choice.id}`).toBeCloseTo(1, 5)
      }
    }
  })

  it('결과에는 게임이 처리할 수 있는 항목만 쓴다', () => {
    for (const event of INTERNAL_EVENTS) {
      for (const choice of event.choices) {
        for (const result of allResults(choice)) {
          for (const key of Object.keys(result)) {
            expect(SUPPORTED_OUTCOME_KEYS.has(key), `${event.id}-${choice.id}: ${key}`).toBe(true)
          }
          if (typeof result.capitalChange === 'string') {
            expect(resolveCashAmount(result.capitalChange, 1000000)).not.toBe(0)
          }
        }
      }
    }
  })

  it('연쇄 이벤트가 가리키는 후속 이벤트가 존재하고 무작위로는 나오지 않는다', () => {
    for (const event of INTERNAL_EVENTS) {
      for (const choice of event.choices) {
        for (const result of allResults(choice)) {
          if (!result.chainEventId) continue
          const next = getInternalEventById(result.chainEventId)
          expect(next, result.chainEventId).not.toBeNull()
          expect(next.chainOnly).toBe(true)
        }
      }
    }
  })
})

describe('이벤트 추첨', () => {
  it('국면과 층수 조건을 지킨다', () => {
    const early = getEligibleInternalEvents({ econPhase: 'boom', floor: 1 })
    expect(early.some(event => event.chainOnly)).toBe(false)
    expect(early.some(event => (event.minFloor || 1) > 1)).toBe(false)
    expect(early.every(event => !event.phases || event.phases.includes('boom'))).toBe(true)

    const recession = getEligibleInternalEvents({ econPhase: 'recession', floor: 50 })
    expect(recession.map(event => event.id)).toContain('I10')
    expect(recession.map(event => event.id)).not.toContain('I09')
  })

  it('후속 이벤트가 예약되어 있으면 반드시 그것이 나온다', () => {
    setSeed('chain')
    const event = rollInternalEvent({ econPhase: 'stable', floor: 30, pendingChainEvent: 'I19_2' })
    expect(event.id).toBe('I19_2')
  })

  it('확률 선택지는 그중 하나의 결과를 돌려준다', () => {
    setSeed('choice')
    const event = getInternalEventById('I01')
    const choice = event.choices.find(item => item.id === 'B')
    const result = resolveChoice(choice, {}, 'analyst')
    expect(choice.outcome.map(outcome => outcome.result)).toContainEqual(result)
  })
})
