import { supabase } from '../lib/supabaseClient'
import { useGameStore } from '../store/useGameStore'
import { getRandomCallCount } from './rng'

// 게스트는 브라우저(localStorage)에, 로그인 사용자는 Supabase에 저장한다.
const GUEST_SLOTS_KEY = 'cr2_guest_slots'

function readGuestSlots() {
  try {
    return JSON.parse(localStorage.getItem(GUEST_SLOTS_KEY) || '{}')
  } catch {
    return {}
  }
}

function writeGuestSlots(slots) {
  try {
    localStorage.setItem(GUEST_SLOTS_KEY, JSON.stringify(slots))
    return true
  } catch {
    return false
  }
}

const EXCLUDE_FIELDS = [
  'currentScreen',
  'isPaused',
  'stagePopup',
  'learningPopup',
  'newAchievements',
  'lastSettlementResult',
]

export function serializeGameState(gameState) {
  const serialized = {}

  for (const [key, value] of Object.entries(gameState)) {
    if (typeof value === 'function') continue
    if (EXCLUDE_FIELDS.includes(key)) continue
    serialized[key] = value
  }

  // 시드 모드에서 이어하기 할 때 같은 난수 위치에서 시작하도록 기록
  serialized.rngCallCount = getRandomCallCount()
  return serialized
}

export function hydrateGameState(savedJson) {
  return { ...(savedJson || {}) }
}

const SAVE_TIMEOUT_MS = 4000

// 저장이 느리거나 응답이 없어도 게임 진행이 멈추지 않도록 시간 제한을 둔다.
export async function saveOnFloorEnter(gameState = useGameStore.getState()) {
  const timeout = new Promise(resolve => {
    setTimeout(() => {
      console.warn('[saveEngine] 저장 응답이 늦어 진행을 계속합니다.')
      resolve(false)
    }, SAVE_TIMEOUT_MS)
  })
  return Promise.race([saveOnFloorEnterInner(gameState), timeout])
}

async function saveOnFloorEnterInner(gameState) {
  const { playerId, currentSlot } = gameState
  if (!currentSlot) return false

  const serialized = serializeGameState(gameState)

  if (!playerId) {
    const slots = readGuestSlots()
    slots[currentSlot] = { game_state: serialized, saved_at: new Date().toISOString() }
    return writeGuestSlots(slots)
  }
  if (!supabase) return false

  try {
    const { error } = await supabase
      .from('save_slots')
      .upsert({
        player_id: playerId,
        slot_number: currentSlot,
        game_state: serialized,
        saved_at: new Date().toISOString(),
      }, {
        onConflict: 'player_id,slot_number',
      })

    if (error) {
      console.error('[saveEngine] saveOnFloorEnter 오류:', error.message, error.details, error.hint)
      return false
    }

    return true
  } catch (e) {
    console.error('[saveEngine] saveOnFloorEnter 예외:', e)
    return false
  }
}

export async function loadSaveSlots(userId) {
  if (!userId) {
    return Object.entries(readGuestSlots())
      .map(([slotNumber, slot]) => ({ slot_number: Number(slotNumber), ...slot }))
      .sort((a, b) => a.slot_number - b.slot_number)
  }
  if (!supabase) return []

  try {
    const { data, error } = await supabase
      .from('save_slots')
      .select('slot_number, game_state, saved_at')
      .eq('player_id', userId)
      .order('slot_number')

    if (error) {
      console.error('[saveEngine] loadSaveSlots 오류:', error.message)
      return []
    }
    return data || []
  } catch {
    return []
  }
}

export async function loadSaveSlot(userId, slotNumber) {
  if (!userId) {
    const slot = readGuestSlots()[slotNumber]
    return slot ? hydrateGameState(slot.game_state) : null
  }
  if (!supabase) return null

  try {
    const { data, error } = await supabase
      .from('save_slots')
      .select('game_state')
      .eq('player_id', userId)
      .eq('slot_number', slotNumber)
      .single()

    if (error || !data) return null
    return hydrateGameState(data.game_state)
  } catch {
    return null
  }
}

export async function deleteSaveSlot(userId, slotNumber) {
  if (!userId) {
    const slots = readGuestSlots()
    delete slots[slotNumber]
    return writeGuestSlots(slots)
  }
  if (!supabase) return false

  try {
    const { error } = await supabase
      .from('save_slots')
      .delete()
      .eq('player_id', userId)
      .eq('slot_number', slotNumber)

    return !error
  } catch {
    return false
  }
}

// 게임 오버나 엔딩에 도달한 판은 이어하기로 되살릴 수 없도록 슬롯을 비운다.
export async function clearFinishedRunSlot(gameState = useGameStore.getState()) {
  const { playerId, currentSlot } = gameState
  if (!currentSlot) return false
  return deleteSaveSlot(playerId || null, currentSlot)
}

export async function saveRecord(userId, recordData) {
  if (!supabase) return false

  try {
    const { error } = await supabase
      .from('records')
      .insert({
        user_id: userId,
        result_type: recordData.result_type,
        clear_grade: recordData.clear_grade || null,
        advisor_id: recordData.advisor_id,
        final_capital: recordData.final_capital,
        clear_floor: recordData.clear_floor,
        playtime: recordData.playtime,
        profit_turns: recordData.profit_turns,
        loss_turns: recordData.loss_turns,
        max_share: recordData.max_share,
        bankruptcy_count: recordData.bankruptcy_count,
        external_events: recordData.external_events,
        event_success_rate: recordData.event_success_rate,
        rival_dominated: recordData.rival_dominated,
        monopol_clears: recordData.monopol_clears || [],
        created_at: new Date().toISOString(),
      })

    return !error
  } catch {
    return false
  }
}

export async function loadAllRecords(userId) {
  if (!supabase) return []

  try {
    const { data, error } = await supabase
      .from('records')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) return []
    return data || []
  } catch {
    return []
  }
}


export async function loadLeaderboard(limit = 20) {
  if (!supabase) return []

  try {
    const { data, error } = await supabase.rpc('get_leaderboard', { p_limit: limit })
    if (error) {
      console.error('[saveEngine] loadLeaderboard 오류:', error.message)
      return []
    }
    return data || []
  } catch {
    return []
  }
}
