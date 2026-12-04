// 게임 전체에서 쓰는 난수. 시드를 정하면 같은 시드끼리는 같은 흐름이 나온다.
// 시드가 없으면 Math.random을 그대로 쓴다.

let seededNext = null
let currentSeed = null
let callCount = 0

function hashSeed(seed) {
  const text = String(seed)
  let h = 1779033703 ^ text.length
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return (h ^ (h >>> 16)) >>> 0
}

function mulberry32(a) {
  let state = a
  return function next() {
    state = (state + 0x6D2B79F5) | 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function setSeed(seed, skip = 0) {
  if (seed === null || seed === undefined || seed === '') {
    seededNext = null
    currentSeed = null
    callCount = 0
    return
  }
  currentSeed = String(seed)
  seededNext = mulberry32(hashSeed(currentSeed))
  callCount = 0
  // 저장 불러오기 시 같은 위치에서 이어가도록 소비한 만큼 건너뛴다.
  for (let i = 0; i < skip; i += 1) random()
}

export function getSeed() {
  return currentSeed
}

export function getRandomCallCount() {
  return callCount
}

export function random() {
  if (!seededNext) return Math.random()
  callCount += 1
  return seededNext()
}

export function randomInt(min, max) {
  return Math.floor(random() * (max - min + 1)) + min
}

export function pick(list) {
  if (!list || list.length === 0) return null
  return list[Math.floor(random() * list.length)]
}

export function todaySeed(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `daily-${y}${m}${d}`
}
