import { calcAllAttractions } from './marketEngine'
import { calcShare, calcTotalDemand } from './demandEngine'
import { getOperatingCost } from './difficultyCurve'
import { applyLoyalShare, getLoyalShare, getMarketExpansion } from './marketDynamics'
import { updateAwareness, updateBrand, getMarketingLimit } from './brandQualityEngine'
import { updateMomentum } from './momentumEngine'
import { updateCreditScore } from './creditEngine'
import { checkBankruptcy, checkGameOver, autoHealthRecovery, checkStreakBonus } from './healthEngine'
import { processInterest, tickLoanDurations } from './loanEngine'
import { transitionPhase, tickActiveEffects } from './econEngine'
import { attemptQualityUpgrade, attemptCostReduction } from './factoryEngine'
import { checkAchievements } from './achievementEngine'
import {
  settleRival,
  checkRivalBankrupt,
  checkMarketIntervention,
  checkSpecialAbility,
  checkBossClearCondition,
  getStageRivalState,
  replaceBankruptRivals,
} from './monopolEngine'
import { isBossStage } from '../constants/monopol'
import { getCurrentTier } from '../constants/productTiers'
import { applyAdvisorOrder, lossHealthDamage } from './advisorEffects'
import { random } from './rng'

export function settle(gameState) {
  const state = {
    ...gameState,
    currentStrategy: gameState.currentStrategy || {},
    activeEffects: gameState.activeEffects || [],
    loans: gameState.loans || [],
    momentumHistory: gameState.momentumHistory || [],
    stats: gameState.stats || {},
    unlockedAchievements: gameState.unlockedAchievements || [],
  }
  const result = {}
  const currentTier = getCurrentTier(state.floor)

  if (state.factoryActionThisTurn) {
    const { type } = state.factoryActionThisTurn
    const factoryResult = type === 'quality'
      ? attemptQualityUpgrade(state)
      : attemptCostReduction(state)

    state.capital -= factoryResult.cost

    if (factoryResult.success) {
      if (type === 'quality') {
        state.quality = factoryResult.newQuality
        state.qualityUpgradeCount = (state.qualityUpgradeCount || 0) + 1
        state.factoryFailStreak = 0
      } else {
        state.costReductionTotal = factoryResult.newCostReductionTotal
        state.costReductionCount = (state.costReductionCount || 0) + 1
        state.costReductionFailStreak = 0
      }
    } else if (type === 'quality') {
      state.factoryFailStreak = (state.factoryFailStreak || 0) + 1
    } else {
      state.costReductionFailStreak = (state.costReductionFailStreak || 0) + 1
    }

    result.factoryResult = factoryResult
  }

  const tierBaseCost = currentTier.baseCost
  const costReductionRate = state.costReductionTotal || 0
  state.cost = Math.floor(tierBaseCost * (1 - costReductionRate))

  const qualityAction = state.currentStrategy?.qualityAction || 'maintain'
  const qualityMultiplier = state.currentStrategy?.qualityMultiplier || 1.0
  const qualityCostMultiplier =
    qualityAction === 'reduce' ? 0.8 :
      qualityAction === 'upgrade' ? 1.25 :
        qualityAction === 'custom' ? qualityMultiplier :
          1.0
  const qualityActionMultiplier =
    qualityAction === 'reduce' ? 0.8 :
      qualityAction === 'upgrade' ? 1.2 :
        qualityAction === 'custom' ? qualityMultiplier :
          1.0
  const effectiveQuality = Math.max(1, Math.floor(state.quality * qualityActionMultiplier))
  result.effectiveQuality = effectiveQuality
  result.qualityCostMultiplier = qualityCostMultiplier

  const marketingLimit = getMarketingLimit(state.capital, state.settings?.marketingLimitMode || 'ratio')
  const validMarketing = Math.min(state.currentStrategy.marketingBudget || 0, marketingLimit)
  result.marketingCost = validMarketing

  const stateWithEffectiveQuality = { ...state, quality: effectiveQuality }
  const allAttractions = calcAllAttractions(stateWithEffectiveQuality)
  const { totalDemand: baseTotalDemand, share: contestedShare } = calcTotalDemand(state, allAttractions)
  const rivalCount = Math.max(allAttractions.length - 1, 1)
  const totalDemand = Math.floor(baseTotalDemand * getMarketExpansion(rivalCount))
  const markup = (state.currentStrategy.price || state.cost * 2) / Math.max(state.cost, 1)
  const loyalShare = getLoyalShare({
    rivalCount,
    prevShare: (state.playerShareHistory || []).at(-1) || 0,
    quality: effectiveQuality,
    brand: state.brand,
    markup,
    lastMarkup: state.lastMarkup,
  })
  const share = applyLoyalShare(contestedShare, loyalShare)
  state.lastMarkup = markup
  result.loyalShare = loyalShare
  result.marketExpansion = getMarketExpansion(rivalCount)
  result.totalDemand = totalDemand
  state.lastTotalDemand = totalDemand

  const activeEffectCostMultiplier = state.activeEffects
    .filter(effect => effect.costMultiplier)
    .reduce((multiplier, effect) => multiplier * effect.costMultiplier, 1)
  const finalCost = Math.floor(state.cost * qualityCostMultiplier * activeEffectCostMultiplier)

  const availableCapital = Math.max(state.capital - validMarketing, 0)
  const maxAffordable = Math.floor(availableCapital / Math.max(finalCost, 1))
  const orderAmount = Math.min(
    applyAdvisorOrder(state.currentStrategy.orderAmount || 0, state.selectedAdvisor),
    maxAffordable,
  )
  const playerDemand = Math.floor(totalDemand * share)
  const actualSales = Math.min(orderAmount, playerDemand)
  const unitPrice = state.currentStrategy.price || state.cost * 2
  const revenue = actualSales * unitPrice
  const totalCost = orderAmount * finalCost

  const totalOperatingCost = getOperatingCost(state.floor)

  const interestRateBonus = state.activeEffects
    .filter(effect => effect.interestRateChange)
    .reduce((sum, effect) => sum + effect.interestRateChange, 0)
  const adjustedLoans = (state.loans || []).map(loan => ({
    ...loan,
    interestRate: Math.max((loan.interestRate || 0.065) + interestRateBonus, 0.01),
  }))
  const stateWithAdjustedLoans = { ...state, loans: adjustedLoans }
  const { interestAmount, isLate, interestPaid } = processInterest(stateWithAdjustedLoans)
  result.interestAmount = interestAmount
  result.interestLate = isLate
  result.interestPaid = interestPaid

  const netProfit = revenue - totalCost - validMarketing - totalOperatingCost - interestAmount
  state.capital += revenue - totalCost - validMarketing - totalOperatingCost - interestAmount
  result.revenue = revenue
  result.totalCost = totalCost
  result.operatingCost = totalOperatingCost
  result.netProfit = netProfit
  result.shareAfter = share
  result.prevShare = (state.playerShareHistory || []).at(-1) || 0
  result.isProfit = netProfit > 0
  result.myDemand = playerDemand
  result.actualSales = actualSales
  result.orderAmount = orderAmount

  state.loans = tickLoanDurations(state.loans)

  state.awareness = updateAwareness(state.awareness, validMarketing, state.brand)
  state.brand = updateBrand(state.brand, netProfit, null)

  const { newHistory, momentum } = updateMomentum(
    state.momentumHistory,
    result.isProfit,
    state.selectedAdvisor,
  )
  state.momentumHistory = newHistory
  state.momentum = momentum

  const creditResult = updateCreditScore(state, result, state.selectedAdvisor)
  state.creditScore = creditResult.newScore
  result.creditResult = creditResult

  if (!result.isProfit) {
    const roll = state.selectedAdvisor === 'guardian' ? random() : 1
    const damage = lossHealthDamage(state.selectedAdvisor, roll)
    result.healthDamageBlocked = damage === 0
    state.health = Math.max(state.health - damage, 0)
  }
  state.health = Math.min(
    state.health + autoHealthRecovery(state.floor, state.selectedAdvisor),
    state.maxHealth,
  )
  state.health = Math.min(
    state.health + checkStreakBonus(newHistory, state.selectedAdvisor),
    state.maxHealth,
  )

  state.bankruptcyTurns = checkBankruptcy(state.capital, state.bankruptcyTurns)
  result.isGameOver = checkGameOver(state.health, state.bankruptcyTurns)

  const forcePhaseEffect = state.activeEffects.find(effect => effect.forcePhase)
  if (forcePhaseEffect) {
    const prevPhase = state.econPhase
    state.econPhase = forcePhaseEffect.forcePhase
    if (prevPhase !== state.econPhase) {
      import('./audioEngine').then(({ onPhaseChange }) => {
        onPhaseChange(state.econPhase)
      })
    }
  } else {
    state.econPhase = transitionPhase(
      state.econPhase,
      state.activeEffects,
      state.floor,
      state.selectedAdvisor,
    )
  }
  state.activeEffects = tickActiveEffects(state.activeEffects)

  const attractionValues = allAttractions.map(attraction => attraction.value)
  const rivalShareById = new Map(
    allAttractions
      .filter(attraction => attraction.id !== 'player')
      .map(attraction => [
        attraction.id,
        calcShare(attraction.value, attractionValues) * (1 - loyalShare),
      ]),
  )
  const activeRivals = Array.isArray(state.rivals) && state.rivals.length > 0
    ? state.rivals
    : [getStageRivalState(state)].filter(Boolean)
  const updatedRivals = activeRivals
    .filter(Boolean)
    .map(rival => settleRival(
      {
        ...rival,
        operatingCost: totalOperatingCost,
        debt: rival.debt || 0,
      },
      share,
      state,
      rivalShareById.get(rival.id) ?? rival.marketShare ?? null,
    ))
  const { rivals: nextRivals, bankrupt, entrant } = isBossStage(state.floor)
    ? { rivals: updatedRivals, bankrupt: [], entrant: null }
    : replaceBankruptRivals(state, updatedRivals)
  result.rivalBankrupt = isBossStage(state.floor)
    ? updatedRivals.length > 0 && updatedRivals.every(rival => checkRivalBankrupt(rival))
    : bankrupt.length > 0
  result.bankruptRivalNames = bankrupt.map(rival => rival.name).filter(Boolean)
  result.newRival = entrant
    ? { id: entrant.id, name: entrant.name, company: entrant.company, tier: entrant.tier }
    : null
  state.rivalBankrupt = result.rivalBankrupt
  result.rivalNetProfit = updatedRivals.reduce((sum, rival) => sum + (rival.netProfit || 0), 0)

  if (bankrupt.length > 0) {
    const defeatedIds = bankrupt.map(rival => rival.id).filter(Boolean)
    const newDefeated = defeatedIds.filter(id => !state.metRivals?.includes(id))
    if (newDefeated.length > 0) {
      state.metRivals = [...(state.metRivals || []), ...newDefeated]
    }
    state.stats = {
      ...(state.stats || {}),
      rivalDominated: (state.stats?.rivalDominated || 0) + bankrupt.length,
    }
  }

  // 파산·교체가 있었거나 이미 라이벌 목록을 쓰고 있으면 목록을 갱신한다.
  if ((Array.isArray(state.rivals) && state.rivals.length > 0) || bankrupt.length > 0) {
    state.rivals = nextRivals
  }
  if (entrant) {
    state.rivalInitialCapital = entrant.initialCapital
    state.stageEntrants = (state.stageEntrants || 0) + 1
  }

  const primaryRival = nextRivals[0] || null
  state.rivalCapital = primaryRival?.capital ?? 0
  state.rivalConsecutiveLoss = primaryRival?.consecutiveLoss ?? 0
  state.rivalNetProfit = result.rivalNetProfit
  state.rivalPrice = primaryRival?.price ?? state.rivalPrice
  state.rivalQuality = primaryRival?.quality ?? state.rivalQuality
  state.rivalOrderAmount = primaryRival?.orderAmount ?? 0
  state.rivalActualSales = primaryRival?.actualSales ?? 0

  const intervention = checkMarketIntervention(state.floor, state.stageTurn)
  if (intervention) {
    state.activeEffects = [
      ...state.activeEffects,
      {
        ...intervention.effect,
        type: intervention.type,
        source: 'MONOPOL',
        remainingTurns: intervention.duration || 1,
      },
    ]
    result.monopolIntervention = intervention
  }

  const specialAbility = checkSpecialAbility(state.floor, state.stageTurn, primaryRival)
  if (specialAbility) {
    result.rivalSpecialAbility = specialAbility
  }

  state.stats = updateStats(state.stats, result, state)

  if (isBossStage(state.floor)) {
    const bossShare = 1 - share
    state.bossShareHistory = [...(state.bossShareHistory || []).slice(-2), bossShare]
    state.bossCounterActive = isRepeatingStrategy(state.currentStrategy, state.bossLastPlayerStrategy)
    state.bossLastPlayerStrategy = { ...state.currentStrategy }
    result.bossClear = checkBossClearCondition(state.bossShareHistory)
  }

  state.stageTurn = (state.stageTurn || 1) + 1
  state.lastCapital = state.capital
  state.factoryActionThisTurn = null

  const newlyUnlocked = checkAchievements(state, result)
  result.newlyUnlocked = newlyUnlocked
  if (newlyUnlocked.length > 0) {
    state.unlockedAchievements = [
      ...new Set([...(state.unlockedAchievements || []), ...newlyUnlocked]),
    ]
  }

  state.revenueHistory = [
    ...(state.revenueHistory || []).slice(-9),
    result.revenue,
  ]
  state.profitHistory = [
    ...(state.profitHistory || []).slice(-9),
    result.netProfit,
  ]
  state.capitalHistory = [
    ...(state.capitalHistory || []).slice(-9),
    state.capital,
  ]

  return { updatedState: state, settlementResult: result }
}

function isRepeatingStrategy(currentStrategy = {}, lastStrategy = null) {
  if (!lastStrategy) return false
  return (
    Math.abs((lastStrategy.price || 0) - (currentStrategy.price || 0)) < 100 &&
    Math.abs((lastStrategy.orderAmount || 0) - (currentStrategy.orderAmount || 0)) < 50
  )
}

function updateStats(stats, result, state) {
  const newPhasesExperienced = [...(stats.phasesExperienced || [])]
  if (!newPhasesExperienced.includes(state.econPhase)) {
    newPhasesExperienced.push(state.econPhase)
  }

  return {
    ...stats,
    playtime: (stats.playtime || 0) + 1,
    profitTurns: result.isProfit
      ? (stats.profitTurns || 0) + 1
      : stats.profitTurns || 0,
    lossTurns: !result.isProfit
      ? (stats.lossTurns || 0) + 1
      : stats.lossTurns || 0,
    maxShare: Math.max(stats.maxShare || 0, result.shareAfter || 0),
    profitStreak: result.isProfit
      ? (stats.profitStreak || 0) + 1
      : 0,
    shareFirstStreak: result.shareAfter > 0.5
      ? (stats.shareFirstStreak || 0) + 1
      : 0,
    bankruptcyCount: state.bankruptcyTurns === 1
      ? (stats.bankruptcyCount || 0) + 1
      : stats.bankruptcyCount || 0,
    phasesExperienced: newPhasesExperienced,
    interestPaidCount: result.interestPaid
      ? (stats.interestPaidCount || 0) + 1
      : stats.interestPaidCount || 0,
    marketingCount: (result.marketingCost || 0) > 0
      ? (stats.marketingCount || 0) + 1
      : stats.marketingCount || 0,
    shareOverSustained: result.shareAfter >= 0.5
      ? (stats.shareOverSustained || 0) + 1
      : 0,
    healthLossCount: !result.isProfit
      ? (stats.healthLossCount || 0) + 1
      : stats.healthLossCount || 0,
    priceShareUp: (result.shareAfter || 0) > (result.prevShare || 0)
      ? (stats.priceShareUp || 0) + 1
      : stats.priceShareUp || 0,
    rivalsDefeated: result.rivalBankrupt
      ? (stats.rivalsDefeated || 0) + 1
      : stats.rivalsDefeated || 0,
    externalEventCount: result.monopolIntervention
      ? (stats.externalEventCount || 0) + 1
      : stats.externalEventCount || 0,
  }
}

export function getMaxOrderAmount(capital, cost, orderCap) {
  const safeCost = Math.max(cost || 3000, 1)

  const capitalBased = Math.max(Math.floor(capital / safeCost), 0)

  if (orderCap && orderCap > 0) {
    return Math.min(capitalBased, orderCap)
  }

  return capitalBased
}
