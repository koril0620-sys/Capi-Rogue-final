import { beforeEach, describe, expect, it, vi } from 'vitest'

// 정산 중 국면이 바뀌면 audioEngine을 불러오는데, 테스트 환경에는 Audio가 없다.
vi.mock('../logic/audioEngine', () => ({
  onPhaseChange: () => {},
  playSFX: () => {},
  playBGM: () => {},
}))

const { useGameStore } = await import('../store/useGameStore')
const { settle } = await import('../logic/settlementEngine')
const { setSeed } = await import('../logic/rng')

function freshState(options = {}) {
  useGameStore.setState({ runOptions: { difficulty: 'normal', seed: 'test-seed', ...options } })
  useGameStore.getState().resetGame('analyst', { name: 'T', company: 'T' }, 1)
  const state = useGameStore.getState()
  return {
    ...state,
    currentStrategy: { price: 6000, orderAmount: 300, marketingBudget: 0 },
  }
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

describe('settle', () => {
  beforeEach(() => setSeed('test-seed'))

  it('한 턴 정산 결과가 숫자로 나온다', () => {
    const { updatedState, settlementResult } = settle(freshState())
    for (const key of ['revenue', 'totalCost', 'netProfit', 'totalDemand', 'shareAfter']) {
      expect(isFiniteNumber(settlementResult[key]), key).toBe(true)
    }
    expect(isFiniteNumber(updatedState.capital)).toBe(true)
    expect(settlementResult.shareAfter).toBeGreaterThanOrEqual(0)
    expect(settlementResult.shareAfter).toBeLessThanOrEqual(1)
  })

  it('판매량은 발주량과 수요를 넘지 않는다', () => {
    const { settlementResult } = settle(freshState())
    expect(settlementResult.actualSales).toBeLessThanOrEqual(settlementResult.orderAmount)
    expect(settlementResult.actualSales).toBeLessThanOrEqual(settlementResult.myDemand)
  })

  it('자본 변화는 순이익과 같다 (공장 투자 없음)', () => {
    const before = freshState()
    const { updatedState, settlementResult } = settle(before)
    expect(updatedState.capital - before.capital).toBe(settlementResult.netProfit)
  })

  it('같은 시드면 같은 결과가 나온다', () => {
    setSeed('same')
    const a = settle(freshState({ seed: 'same' })).settlementResult
    setSeed('same')
    const b = settle(freshState({ seed: 'same' })).settlementResult
    expect(a.netProfit).toBe(b.netProfit)
  })

  it('20턴을 연속으로 돌려도 값이 깨지지 않는다', () => {
    let state = freshState()
    for (let turn = 0; turn < 20; turn += 1) {
      const { updatedState } = settle(state)
      expect(isFiniteNumber(updatedState.capital), `turn ${turn}`).toBe(true)
      expect(isFiniteNumber(updatedState.awareness), `turn ${turn}`).toBe(true)
      expect(updatedState.health).toBeGreaterThanOrEqual(0)
      state = {
        ...updatedState,
        floor: state.floor + 1,
        currentStrategy: state.currentStrategy,
      }
    }
  })

  it('어려움 난이도는 시작 자본이 적고 라이벌 자본이 크다', () => {
    const normal = freshState()
    const hard = freshState({ difficulty: 'hard' })
    expect(hard.capital).toBeLessThan(normal.capital)
    expect(hard.rivalCapital).toBeGreaterThan(normal.rivalCapital)
  })
})
