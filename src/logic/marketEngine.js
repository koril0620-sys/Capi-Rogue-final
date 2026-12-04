import { calcAttraction, calcShare } from './demandEngine'
import { getCurrentStage } from '../constants/monopol'
import { RIVALS } from '../constants/rivals'
import { getCurrentTier } from '../constants/productTiers'
import { applyAdvisorAttraction } from './advisorEffects'

const GROUPS = ['quality', 'brand', 'price', 'general']

// 소비자 그룹(품질/브랜드/가격/일반)마다 매력도 단위가 달라서, 그대로 평균 내면
// 브랜드×인지도 항이 나머지를 압도한다(가격·품질이 거의 안 먹힘).
// 그래서 그룹마다 경쟁자 평균으로 나눠 정규화한 뒤, 티어의 소비자 비율로 가중합한다.
export function calcAllAttractions(gameState) {
  const stage = getCurrentStage(gameState.floor)
  const activeRivals = Array.isArray(gameState.rivals) && gameState.rivals.length > 0
    ? gameState.rivals
    : stage ? [{ id: stage.rival }] : []
  const consumerRatio = getCurrentTier(gameState.floor || 1).consumerRatio

  const playerPrice = gameState.currentStrategy.price || gameState.cost * 2
  const entities = [{
    id: 'player',
    stats: {
      quality: gameState.quality,
      brand: gameState.brand,
      awareness: gameState.awareness,
      price: playerPrice,
    },
  }]

  activeRivals.forEach((activeRival) => {
    const rival = getRivalById(activeRival.id)
    if (!rival) return
    entities.push({
      id: rival.id,
      stats: {
        quality: activeRival.quality || rival.stats.quality,
        brand: activeRival.brand || rival.stats.brand,
        awareness: activeRival.awareness || rival.stats.awareness || 20,
        price: activeRival.price || gameState.rivalPrice || gameState.cost * 2,
      },
    })
  })

  const raw = entities.map(entity =>
    GROUPS.map(group => calcAttraction(entity.stats, group, gameState.econPhase)),
  )
  const groupMeans = GROUPS.map((_, g) =>
    raw.reduce((sum, row) => sum + row[g], 0) / raw.length,
  )

  const result = entities.map((entity, index) => ({
    id: entity.id,
    value: GROUPS.reduce((sum, group, g) =>
      sum + (consumerRatio[group] ?? 0.25) * (raw[index][g] / Math.max(groupMeans[g], 1e-9)), 0),
  }))

  const primaryRivalPrice = entities[1]?.stats.price || 0
  result[0].value = applyAdvisorAttraction(
    result[0].value,
    gameState.selectedAdvisor,
    playerPrice,
    primaryRivalPrice,
  )

  return result
}

function getRivalById(id) {
  return RIVALS.find(rival => rival.id === id) || null
}

export function calcPlayerShare(gameState) {
  const allAttractions = calcAllAttractions(gameState)
  const playerAttr = allAttractions.find(attraction => attraction.id === 'player')?.value || 0
  return calcShare(playerAttr, allAttractions.map(attraction => attraction.value))
}

export function calcRivalShare(gameState) {
  const allAttractions = calcAllAttractions(gameState)
  const rivalAttr = allAttractions.find(attraction => attraction.id !== 'player')?.value || 0
  return calcShare(rivalAttr, allAttractions.map(attraction => attraction.value))
}

export function calculateMarketShare() {
  return 0
}
