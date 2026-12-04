/* global process */
// 어드바이저 밸런스 시뮬레이터
//   npm run sim            (기본 300판씩)
//   SIM_RUNS=1000 npm run sim
// 실제 게임 로직(settle, 이벤트, 보상, 라이벌 교체)을 그대로 쓰고,
// 화면에서 사람이 고르는 부분만 간단한 봇이 대신한다.
import { test } from 'vitest'

globalThis.Audio = class { play() { return Promise.resolve() } pause() {} }
const memory = {}
globalThis.localStorage = {
  getItem: key => memory[key] ?? null,
  setItem: (key, value) => { memory[key] = String(value) },
  removeItem: key => { delete memory[key] },
}

const { useGameStore } = await import('../src/store/useGameStore')
const { setSeed, random } = await import('../src/logic/rng')
const { settle } = await import('../src/logic/settlementEngine')
const { calcAllAttractions } = await import('../src/logic/marketEngine')
const { calcShare } = await import('../src/logic/demandEngine')
const {
  rollInternalEventOptions, rollExternalEvent, rollRivalEvent,
  resolveEventChoice, applyEventOutcome,
} = await import('../src/logic/eventEngine')
const { scaleExternalEffect } = await import('../src/logic/advisorEffects')
const { getRewardGrade, getRewardOptions, applyReward } = await import('../src/logic/rewardEngine')
const {
  evaluateRivalPerformance, getNextRival, reinforceRivals, getRivalInitialCapital,
} = await import('../src/logic/monopolEngine')
const { getCurrentStage, isNewStage } = await import('../src/constants/monopol')
const { getCurrentTier, isNewTier } = await import('../src/constants/productTiers')

// 봇 선택용 난수 (게임 난수와 분리, 판마다 고정)
let botState = 1
function botRandom() {
  botState = (botState + 0x6D2B79F5) | 0
  let t = botState
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const ADVISORS = ['raider', 'guardian', 'analyst', 'gambler']
const RUNS = Number(process.env.SIM_RUNS || 300)
const DIFFICULTY = process.env.SIM_DIFFICULTY || 'normal'

// 어드바이저 성향대로 고르는 선택지 비율 (SAFE, NORMAL, GAMBLE, ABSURD)
const CHOICE_WEIGHTS = {
  raider: [0.30, 0.40, 0.20, 0.10],
  guardian: [0.55, 0.35, 0.07, 0.03],
  analyst: [0.35, 0.45, 0.15, 0.05],
  gambler: [0.20, 0.30, 0.30, 0.20],
}
const TYPES = ['SAFE', 'NORMAL', 'GAMBLE', 'ABSURD']

function pickChoice(event, advisorId) {
  const weights = CHOICE_WEIGHTS[process.env.SIM_POLICY || advisorId]
  const available = event.choices
  const weighted = available.map(choice => weights[TYPES.indexOf(choice.type)] ?? 0.1)
  const total = weighted.reduce((a, b) => a + b, 0)
  let roll = botRandom() * total
  for (let i = 0; i < available.length; i++) {
    roll -= weighted[i]
    if (roll <= 0) return available[i]
  }
  return available[available.length - 1]
}

// 봇의 가격/발주: 가격 4개 중 예상 이익이 가장 큰 것, 발주는 예상 수요만큼
function chooseStrategy(state) {
  const tier = getCurrentTier(state.floor)
  const cost = Math.floor(tier.baseCost * (1 - (state.costReductionTotal || 0)))
  const demand = state.lastTotalDemand || tier.baseDemand
  let best = null

  for (const mult of [1.3, 2, 3, 4]) {
    const price = Math.floor(cost * mult)
    const probe = { ...state, currentStrategy: { ...state.currentStrategy, price } }
    const attractions = calcAllAttractions(probe)
    const player = attractions.find(a => a.id === 'player')?.value || 0.001
    const share = calcShare(player, attractions.map(a => a.value))
    const maxAffordable = Math.max(Math.floor(state.capital / cost), 0)
    const order = Math.min(Math.floor(demand * share), maxAffordable)
    const profit = order * (price - cost)
    if (!best || profit > best.profit) best = { price, order, profit }
  }

  return {
    ...state.currentStrategy,
    price: best.price,
    orderAmount: best.order,
    qualityMode: 'maintain',
    qualityAction: 'maintain',
    marketingBudget: 0,
  }
}

function pickReward(state) {
  const grade = getRewardGrade(state.momentum, state.momentumHistory)
  const options = getRewardOptions(grade, state)
  const lowHealth = state.health <= Math.ceil(state.maxHealth / 2)
  const option = (lowHealth && options.find(o => o.effect.type.startsWith('HEALTH')))
    || options.find(o => o.effect.type === 'CAPITAL')
    || options.find(o => o.effect.type === 'QUALITY')
    || options[0]
  return applyReward(option.effect, state)
}

function enterFloor(state, prevFloor) {
  const floor = state.floor
  if (isNewStage(prevFloor, floor) || (prevFloor === 0 && floor === 1)) {
    const stage = getCurrentStage(floor)
    if (stage) {
      const rivalCapital = getRivalInitialCapital(floor, state.capital, state.difficulty)
      Object.assign(state, {
        rivalCapital,
        rivalInitialCapital: rivalCapital,
        rivalConsecutiveLoss: 0,
        rivalBankrupt: false,
        rivals: [],
        stageEntrants: 0,
        stageTurn: 1,
        currentStageId: stage.id,
      })
    }
  }
  if (isNewTier(prevFloor, floor)) state.rivalCost = getCurrentTier(floor).baseCost
}

function playRun(advisorId, seed) {
  useGameStore.setState({ runOptions: { difficulty: DIFFICULTY, seed: `sim-${seed}` }, playerId: null })
  useGameStore.getState().resetGame(advisorId, { ceoName: 'sim', companyName: 'sim' }, 1)
  let state = { ...useGameStore.getState() }
  enterFloor(state, 0)

  for (let guard = 0; guard < 400; guard++) {
    state.currentStrategy = chooseStrategy(state)

    // 정산 전 내부 사건
    const options = rollInternalEventOptions(state)
    if (options) {
      const event = options[Math.floor(botRandom() * options.length)]
      const choice = pickChoice(event, advisorId)
      const { outcome, gambleStreak } = resolveEventChoice(choice, state, advisorId)
      const before = state.health
      state = { ...state, ...applyEventOutcome(state, outcome), stats: { ...state.stats, gambleStreak } }
      globalThis.__simStats.maxCombo = Math.max(globalThis.__simStats.maxCombo || 0, gambleStreak)
      globalThis.__simStats.eventHp += Math.min(state.health - before, 0)
      globalThis.__simStats.eventHpGain += Math.max(state.health - before, 0)
      if (state.health <= 0) return { floor: state.floor, result: 'health' }
    }

    const { updatedState, settlementResult } = settle(state)
    if (!settlementResult.isProfit) globalThis.__simStats.lossTurns++
    globalThis.__simStats.turns++
    {
      // 경쟁자 수별 적자율과 점유율 (라이벌 2명이 붙은 구간이 얼마나 힘든지 보기 위함)
      const rivalCount = Math.max((state.rivals || []).length, 1)
      const bucket = (globalThis.__simStats.byRivals[rivalCount] ||= { turns: 0, loss: 0, share: 0 })
      bucket.turns++
      bucket.loss += settlementResult.isProfit ? 0 : 1
      bucket.share += settlementResult.shareAfter || 0
    }
    {
      // 10층 구간별 적자율 (난이도 곡선)
      const band = Math.min(Math.floor((state.floor - 1) / 10), 11)
      const b = (globalThis.__simStats.byBand[band] ||= { turns: 0, loss: 0 })
      b.turns++
      b.loss += settlementResult.isProfit ? 0 : 1
    }
    if (globalThis.__SIM_TRACE) process.stdout.write(`F${state.floor} cap=${Math.round(state.capital/1e4)} hp=${state.health} price=${state.currentStrategy.price} order=${state.currentStrategy.orderAmount} share=${(settlementResult.shareAfter||0).toFixed(2)} dem=${settlementResult.totalDemand} sales=${settlementResult.actualSales} net=${Math.round(settlementResult.netProfit/1e4)} op=${Math.round(settlementResult.operatingCost/1e4)} rivals=${(state.rivals||[]).length} rivalPrice=${state.rivalPrice}\n`)
    state = {
      ...updatedState,
      playerShareHistory: [...(state.playerShareHistory || []), settlementResult.shareAfter || 0],
    }

    if (settlementResult.isGameOver) {
      return { floor: state.floor, result: state.health <= 0 ? 'health' : 'bankrupt' }
    }
    if (settlementResult.bossClear) return { floor: state.floor, result: 'clear' }

    // 다음 층으로 (ResultScreen.handleNextFloor)
    const evalResult = evaluateRivalPerformance(state)
    if (evalResult?.action === 'replace_rival') {
      const next = getNextRival(state)
      if (next) state.rivals = [next]
    } else if (evalResult?.action === 'add_rival') {
      const reinforced = reinforceRivals(state)
      if (reinforced) state.rivals = reinforced
    }

    const stage = getCurrentStage(state.floor)
    const external = rollExternalEvent(state.floor, state.activeEffects)
    const rivalEvent = stage ? rollRivalEvent(stage.tier) : null
    if (external) {
      const effect = scaleExternalEffect(external.effect, advisorId)
      state.activeEffects = [...state.activeEffects, { ...effect, remainingTurns: effect.duration || 1, source: 'EXTERNAL' }]
    }
    if (rivalEvent) {
      state.activeEffects = [...state.activeEffects, { ...rivalEvent.effect, remainingTurns: rivalEvent.effect.duration || 1, source: 'RIVAL' }]
    }

    const prevFloor = state.floor
    const nextFloor = prevFloor + 1
    if (nextFloor > 120) return { floor: 120, result: 'clear' }
    state.floor = nextFloor
    if (nextFloor % 5 === 0) state = pickReward(state)
    enterFloor(state, prevFloor)
  }
  return { floor: state.floor, result: 'stuck' }
}

function summarize(advisorId) {
  globalThis.__simStats = { eventHp: 0, eventHpGain: 0, lossTurns: 0, turns: 0, byRivals: {}, byBand: [] }
  const deathFloors = []
  const floors = []
  const results = { clear: 0, bankrupt: 0, health: 0, stuck: 0 }
  for (let i = 0; i < RUNS; i++) {
    botState = i * 7919 + 1
    setSeed(`sim-${advisorId}-${i}`)
    const run = playRun(advisorId, `${advisorId}-${i}`)
    floors.push(run.floor)
    if (run.result !== 'clear') deathFloors.push(run.floor)
    results[run.result]++
  }
  floors.sort((a, b) => a - b)
  const avg = floors.reduce((a, b) => a + b, 0) / floors.length
  const pct = n => `${Math.round((n / RUNS) * 100)}%`
  return {
    advisor: advisorId,
    runs: RUNS,
    clear: `${results.clear} (${pct(results.clear)})`,
    avgFloor: avg.toFixed(1),
    medianFloor: floors[Math.floor(floors.length / 2)],
    reach30: pct(floors.filter(f => f >= 30).length),
    reach60: pct(floors.filter(f => f >= 60).length),
    deathByBankrupt: results.bankrupt,
    deathByHealth: results.health,
    stuck: results.stuck,
    lossTurnRate: `${Math.round((globalThis.__simStats.lossTurns / globalThis.__simStats.turns) * 100)}%`,
    eventHpLossPerRun: (globalThis.__simStats.eventHp / RUNS).toFixed(1),
    eventHpGainPerRun: (globalThis.__simStats.eventHpGain / RUNS).toFixed(1),
    byRivalCount: Object.entries(globalThis.__simStats.byRivals)
      .map(([n, b]) => `${n}명: 적자 ${Math.round((b.loss / b.turns) * 100)}% 점유 ${Math.round((b.share / b.turns) * 100)}% (${b.turns}턴)`)
      .join(' / '),
    // 구간 진입 판 대비 그 구간에서 탈락한 비율(위험률)과 적자율
    curve: Array.from({ length: 12 }, (_, band) => {
      const lo = band * 10
      const entered = floors.filter(f => f > lo).length
      const died = deathFloors.filter(f => f > lo && f <= lo + 10).length
      const b = globalThis.__simStats.byBand[band] || { turns: 0, loss: 0 }
      return {
        band: `${lo + 1}-${lo + 10}`,
        hazard: entered ? Math.round((died / entered) * 1000) / 10 : 0,
        loss: b.turns ? Math.round((b.loss / b.turns) * 1000) / 10 : 0,
      }
    }),
    deathFloorBuckets: [0, 20, 40, 60, 80, 100].map(lo => `${lo + 1}-${lo + 20}:${deathFloors.filter(f => f > lo && f <= lo + 20).length}`).join(' '),
  }
}

test('advisor balance', () => {
  void random
  const rows = ADVISORS.map(summarize)
  process.stdout.write('\n' + JSON.stringify(rows, null, 1) + '\n')
}, 600000)

test.runIf(process.env.SIM_TRACE)('trace one run', () => {
  globalThis.__SIM_TRACE = true
  setSeed('sim-trace')
  const run = playRun(process.env.SIM_TRACE, 'trace')
  process.stdout.write(JSON.stringify(run) + '\n')
  globalThis.__SIM_TRACE = false
})
