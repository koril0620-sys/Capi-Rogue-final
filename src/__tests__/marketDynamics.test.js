import { describe, expect, it } from 'vitest'
import {
  applyLoyalShare, getLoyalShare, getMarketExpansion, LOYAL_MAX_SHARE,
} from '../logic/marketDynamics'
import { reinforceRivals } from '../logic/monopolEngine'

describe('시장 확대', () => {
  it('라이벌 1명이면 그대로, 2명이면 40% 커진다', () => {
    expect(getMarketExpansion(1)).toBe(1)
    expect(getMarketExpansion(2)).toBeCloseTo(1.4)
  })
})

describe('단골 고객', () => {
  const base = { prevShare: 0.4, quality: 8, brand: 2, markup: 3, lastMarkup: 3 }

  it('라이벌 1명일 때는 없다', () => {
    expect(getLoyalShare({ ...base, rivalCount: 1 })).toBe(0)
  })

  it('라이벌 2명이면 지난달 점유율의 30% × 충성도', () => {
    expect(getLoyalShare({ ...base, rivalCount: 2 })).toBeCloseTo(0.12)
  })

  it('마진율을 10% 넘게 올리면 절반이 떠난다', () => {
    expect(getLoyalShare({ ...base, rivalCount: 2, markup: 3.5 })).toBeCloseTo(0.06)
  })

  it('상한이 있고, 점유율 합은 1을 넘지 않는다', () => {
    const loyal = getLoyalShare({ ...base, rivalCount: 2, prevShare: 1, quality: 20, brand: 10 })
    expect(loyal).toBeLessThanOrEqual(LOYAL_MAX_SHARE)
    const share = applyLoyalShare(0.2, loyal)
    expect(share).toBeGreaterThan(0.2)
    expect(share + 0.8 * (1 - loyal)).toBeCloseTo(1)
  })
})

describe('MONOPOL 증원', () => {
  it('스테이지 라이벌을 남긴 채 한 명을 더 붙인다', () => {
    const state = {
      floor: 30, capital: 5000000, rivals: [], rivalCapital: 2000000, rivalInitialCapital: 4000000,
      rivalPrice: 12000, rivalCost: 8000, rivalQuality: 8, rivalConsecutiveLoss: 1,
    }
    const rivals = reinforceRivals(state)
    expect(rivals).toHaveLength(2)
    expect(rivals[0].capital).toBe(2000000)
    expect(rivals[0].consecutiveLoss).toBe(1)
    expect(rivals[1].id).not.toBe(rivals[0].id)
    expect(reinforceRivals({ ...state, rivals })).toBeNull()
  })
})
