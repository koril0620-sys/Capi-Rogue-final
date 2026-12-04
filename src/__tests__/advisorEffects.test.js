import { describe, expect, it } from 'vitest'
import {
  applyAdvisorAttraction,
  applyAdvisorOrder,
  lossHealthDamage,
  adjustEventHealthChange,
  scaleExternalEffect,
} from '../logic/advisorEffects'
import { calcAllAttractions } from '../logic/marketEngine'
import { calcShare } from '../logic/demandEngine'
import { resolveEventChoice } from '../logic/eventEngine'
import { setSeed } from '../logic/rng'

describe('advisor effects', () => {
  it('Raider gets an attraction bonus, more when cheaper than the rival', () => {
    expect(applyAdvisorAttraction(1, 'analyst', 5000, 6000)).toBe(1)
    const flat = applyAdvisorAttraction(1, 'raider', 7000, 6000)
    const cheaper = applyAdvisorAttraction(1, 'raider', 4000, 6000)
    expect(flat).toBeCloseTo(1.03)
    expect(cheaper).toBeGreaterThan(flat)
    expect(cheaper).toBeLessThanOrEqual(1.03 * 1.05 + 1e-9)
  })

  it('Guardian orders 5% less and can block loss damage', () => {
    expect(applyAdvisorOrder(1000, 'guardian')).toBe(950)
    expect(applyAdvisorOrder(1000, 'raider')).toBe(1000)
    expect(lossHealthDamage('guardian', 0.1)).toBe(0)
    expect(lossHealthDamage('guardian', 0.5)).toBe(1)
    expect(lossHealthDamage('raider', 0.1)).toBe(1)
  })

  it('Guardian takes 1 less event damage, never turning it into healing', () => {
    expect(adjustEventHealthChange(-2, 'guardian')).toBe(-1)
    expect(adjustEventHealthChange(-1, 'guardian')).toBe(0)
    expect(adjustEventHealthChange(2, 'guardian')).toBe(2)
    expect(adjustEventHealthChange(-2, 'analyst')).toBe(-2)
  })

  it('Gambler external effects are 1.3x stronger both ways', () => {
    const effect = { demandMultiplier: 0.8, costMultiplier: 1.1, interestRateChange: 0.01, duration: 2 }
    const scaled = scaleExternalEffect(effect, 'gambler')
    expect(scaled.demandMultiplier).toBeCloseTo(0.74)
    expect(scaled.costMultiplier).toBeCloseTo(1.13)
    expect(scaled.interestRateChange).toBeCloseTo(0.013)
    expect(scaled.duration).toBe(2)
    expect(scaleExternalEffect(effect, 'raider')).toBe(effect)
  })

  it('event health bonuses are applied through resolveEventChoice', () => {
    setSeed('advisor-test')
    const choice = {
      type: 'GAMBLE',
      outcome: [
        { prob: 0.95, result: { capitalChange: '+SM' } },
        { prob: 0.05, result: { capitalChange: '-SM' } },
      ],
    }
    const { outcome } = resolveEventChoice(choice, { capital: 1000000 }, 'raider')
    expect(outcome.healthChange).toBe(1)
  })
})

describe('market share', () => {
  const base = {
    floor: 1,
    quality: 8,
    brand: 2,
    awareness: 4,
    cost: 3000,
    econPhase: 'stable',
    rivals: [],
    rivalPrice: 6000,
    selectedAdvisor: 'analyst',
  }

  function playerShare(price, extra = {}) {
    const state = { ...base, ...extra, currentStrategy: { price } }
    const all = calcAllAttractions(state)
    return calcShare(all[0].value, all.map(a => a.value))
  }

  it('price and quality actually move market share', () => {
    expect(playerShare(4000)).toBeGreaterThan(playerShare(12000) + 0.1)
    expect(playerShare(6000, { quality: 20 })).toBeGreaterThan(playerShare(6000, { quality: 5 }))
  })
})
