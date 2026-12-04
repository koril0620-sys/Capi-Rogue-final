/* global process */
import { test } from 'vitest'
import { INTERNAL_EVENTS } from '../src/constants/events/internal'
import { INTERNAL_EVENTS_EXTRA } from '../src/constants/events/internalExtra'

const CASH = { '+SM': 5, '+MD': 10, '+LG': 20, '-SM': -5, '-MD': -10, '-LG': -20 }
const KEYS = ['cap', 'healthChange', 'qualityChange', 'brandChange', 'creditChange', 'awarenessChange']

test('choice EV', () => {
  const agg = {}
  for (const ev of [...INTERNAL_EVENTS, ...INTERNAL_EVENTS_EXTRA]) {
    for (const c of ev.choices) {
      const outs = Array.isArray(c.outcome) ? c.outcome : [{ prob: 1, result: c.outcome }]
      const a = agg[c.type] ||= { n: 0, cap: 0, healthChange: 0, qualityChange: 0, brandChange: 0, creditChange: 0, awarenessChange: 0 }
      a.n++
      for (const o of outs) {
        const r = o.result
        a.cap += o.prob * (CASH[r.capitalChange] || 0)
        for (const k of KEYS.slice(1)) a[k] += o.prob * (r[k] || 0)
      }
    }
  }
  for (const [t, a] of Object.entries(agg)) {
    process.stdout.write(`${t.padEnd(7)} n=${a.n} ` + KEYS.map(k => `${k.replace('Change', '')}=${(a[k] / a.n).toFixed(2)}`).join(' ') + '\n')
  }
})
