import { META_PERKS } from '../constants/metaPerks'
import { getDifficulty } from '../constants/difficulty'

const META_KEY_PREFIX = 'cr2_meta_'

function storageKey(playerId) {
  return `${META_KEY_PREFIX}${playerId || 'guest'}`
}

export function emptyMeta() {
  return { points: 0, totalEarned: 0, perks: {}, runs: 0, bestFloor: 0 }
}

export function loadMeta(playerId) {
  try {
    const raw = localStorage.getItem(storageKey(playerId))
    if (!raw) return emptyMeta()
    return { ...emptyMeta(), ...JSON.parse(raw) }
  } catch {
    return emptyMeta()
  }
}

export function saveMeta(playerId, meta) {
  try {
    localStorage.setItem(storageKey(playerId), JSON.stringify(meta))
  } catch {
    // 저장소를 못 쓰는 환경은 무시
  }
}

// 한 판의 결과로 받는 캐피 포인트
export function calcRunPoints({ floor = 1, resultType = 'BANKRUPT', grade = null, difficulty = 'normal', rivalsDefeated = 0 }) {
  let points = Math.floor(floor / 10)
  points += rivalsDefeated
  if (resultType === 'CLEAR') {
    points += 10
    points += { S: 8, A: 5, B: 3, C: 1 }[grade] || 0
  }
  return Math.max(1, Math.round(points * getDifficulty(difficulty).metaPointMultiplier))
}

export function awardRunPoints(meta, runInfo) {
  const earned = calcRunPoints(runInfo)
  return {
    earned,
    meta: {
      ...meta,
      points: meta.points + earned,
      totalEarned: meta.totalEarned + earned,
      runs: meta.runs + 1,
      bestFloor: Math.max(meta.bestFloor, runInfo.floor || 0),
    },
  }
}

export function getPerkLevel(meta, perkId) {
  return meta.perks?.[perkId] || 0
}

export function getNextPerkCost(meta, perkId) {
  const perk = META_PERKS.find(item => item.id === perkId)
  if (!perk) return null
  const level = getPerkLevel(meta, perkId)
  if (level >= perk.maxLevel) return null
  return perk.costs[level]
}

export function buyPerk(meta, perkId) {
  const cost = getNextPerkCost(meta, perkId)
  if (cost === null || meta.points < cost) return null
  return {
    ...meta,
    points: meta.points - cost,
    perks: { ...meta.perks, [perkId]: getPerkLevel(meta, perkId) + 1 },
  }
}

// 새 게임 시작 수치에 난이도와 영구 강화를 적용
export function buildStartingStats({ advisorId, difficulty = 'normal', meta = emptyMeta() }) {
  const diff = getDifficulty(difficulty)
  const baseHealth = (advisorId === 'raider' ? 8 : 10) + diff.healthBonus
  let run = {
    capital: diff.startCapital,
    maxHealth: Math.max(baseHealth, 3),
    creditScore: 70,
    brand: 2,
    awareness: 10,
    quality: 8,
    cost: 3000,
  }
  for (const perk of META_PERKS) {
    const level = getPerkLevel(meta, perk.id)
    if (level > 0) run = perk.apply(run, level)
  }
  return run
}
