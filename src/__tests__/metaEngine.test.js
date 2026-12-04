import { describe, expect, it } from 'vitest'
import {
  awardRunPoints,
  buildStartingStats,
  buyPerk,
  calcRunPoints,
  emptyMeta,
  getNextPerkCost,
} from '../logic/metaEngine'
import { META_PERKS } from '../constants/metaPerks'

describe('metaEngine', () => {
  it('최소 1포인트는 준다', () => {
    expect(calcRunPoints({ floor: 1 })).toBe(1)
  })

  it('클리어와 등급, 난이도가 점수에 반영된다', () => {
    const normal = calcRunPoints({ floor: 120, resultType: 'CLEAR', grade: 'S' })
    expect(normal).toBe(12 + 10 + 8)
    expect(calcRunPoints({ floor: 120, resultType: 'CLEAR', grade: 'S', difficulty: 'hard' }))
      .toBe(Math.round(normal * 1.5))
  })

  it('포인트가 쌓이고 최고 층수를 기록한다', () => {
    const { earned, meta } = awardRunPoints(emptyMeta(), { floor: 45, rivalsDefeated: 2 })
    expect(earned).toBe(6)
    expect(meta.points).toBe(6)
    expect(meta.bestFloor).toBe(45)
    expect(meta.runs).toBe(1)
  })

  it('포인트가 부족하면 살 수 없다', () => {
    expect(buyPerk(emptyMeta(), 'seed_money')).toBeNull()
  })

  it('강화를 사면 레벨이 오르고 다음 가격이 바뀐다', () => {
    const meta = { ...emptyMeta(), points: 100 }
    const bought = buyPerk(meta, 'seed_money')
    expect(bought.perks.seed_money).toBe(1)
    expect(bought.points).toBe(97)
    expect(getNextPerkCost(bought, 'seed_money')).toBe(6)
  })

  it('최대 레벨이면 더 살 수 없다', () => {
    const perk = META_PERKS.find(item => item.id === 'stamina')
    const meta = { ...emptyMeta(), points: 100, perks: { stamina: perk.maxLevel } }
    expect(getNextPerkCost(meta, 'stamina')).toBeNull()
    expect(buyPerk(meta, 'stamina')).toBeNull()
  })

  it('시작 수치에 난이도와 강화가 적용된다', () => {
    const base = buildStartingStats({ advisorId: 'analyst' })
    expect(base).toMatchObject({ capital: 5000000, maxHealth: 10, cost: 3000 })

    const hardRaider = buildStartingStats({ advisorId: 'raider', difficulty: 'hard' })
    expect(hardRaider.capital).toBe(4000000)
    expect(hardRaider.maxHealth).toBe(6)

    const boosted = buildStartingStats({
      advisorId: 'analyst',
      meta: { ...emptyMeta(), perks: { seed_money: 2, stamina: 1, cost: 3 } },
    })
    expect(boosted.capital).toBe(6000000)
    expect(boosted.maxHealth).toBe(11)
    expect(boosted.cost).toBe(2700)
  })
})
