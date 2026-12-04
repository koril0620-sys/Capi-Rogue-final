import { describe, expect, it } from 'vitest'
import { random, setSeed, getRandomCallCount, todaySeed } from '../logic/rng'

describe('rng', () => {
  it('같은 시드는 같은 수열을 만든다', () => {
    setSeed('abc')
    const a = Array.from({ length: 5 }, () => random())
    setSeed('abc')
    const b = Array.from({ length: 5 }, () => random())
    expect(a).toEqual(b)
    a.forEach(value => {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    })
  })

  it('다른 시드는 다른 수열을 만든다', () => {
    setSeed('abc')
    const a = random()
    setSeed('abd')
    expect(random()).not.toBe(a)
  })

  it('skip으로 저장 위치에서 이어간다', () => {
    setSeed('resume')
    random()
    random()
    const count = getRandomCallCount()
    const next = random()
    setSeed('resume', count)
    expect(random()).toBe(next)
  })

  it('시드를 지우면 Math.random으로 돌아간다', () => {
    setSeed(null)
    expect(getRandomCallCount()).toBe(0)
    random()
    expect(getRandomCallCount()).toBe(0)
  })

  it('오늘의 시드는 날짜로 만든다', () => {
    expect(todaySeed(new Date(2026, 11, 4))).toBe('daily-20261204')
  })
})
