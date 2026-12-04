import { supabase } from '../lib/supabaseClient'
import { useGameStore } from '../store/useGameStore'

// Supabase Auth는 이메일 기반이라, 아이디를 내부용 이메일로 바꿔서 사용한다.
// 실제 메일은 보내지 않으므로 Supabase 대시보드에서 "Confirm email"을 꺼야 한다.
const AUTH_EMAIL_DOMAIN = import.meta.env.VITE_AUTH_EMAIL_DOMAIN || 'capirogue.app'
const NO_REMEMBER_KEY = 'cr2_no_remember'
const SESSION_ALIVE_KEY = 'cr2_session_alive'
const LEGACY_AUTH_KEY = 'cr2_auth'

export function usernameToEmail(username) {
  const normalized = username.trim().toLowerCase()
  if (/^[a-z0-9_.-]+$/.test(normalized)) {
    return `${normalized}@${AUTH_EMAIL_DOMAIN}`
  }
  // 한글 등 비 ASCII 아이디는 UTF-8 hex로 인코딩
  const hex = Array.from(new TextEncoder().encode(normalized))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')
  return `x${hex}@${AUTH_EMAIL_DOMAIN}`
}

// 예전 버전에서 쓰던 비밀번호 해시. 기존 계정을 Supabase Auth로 옮길 때만 사용한다.
function legacyHashPassword(password) {
  let hash = 0
  for (let i = 0; i < password.length; i += 1) {
    hash = ((hash << 5) - hash) + password.charCodeAt(i)
    hash |= 0
  }
  return String(hash)
}

function applyAccount(account) {
  useGameStore.getState().setPlayerId(account.id)
  useGameStore.getState().setUserType(account.user_type || 'general')
}

function setRememberMe(rememberMe) {
  try {
    if (rememberMe) {
      localStorage.removeItem(NO_REMEMBER_KEY)
    } else {
      localStorage.setItem(NO_REMEMBER_KEY, '1')
      sessionStorage.setItem(SESSION_ALIVE_KEY, '1')
    }
  } catch {
    // 저장소 접근 불가 환경은 무시
  }
}

async function fetchAccount(userId) {
  const { data, error } = await supabase
    .from('player_accounts')
    .select('id, username, user_type')
    .eq('id', userId)
    .maybeSingle()
  if (error) return null
  return data
}

// 가입 도중 프로필 저장만 실패한 계정은 로그인할 때 프로필을 만들어 준다.
async function createProfile(userId, username, userType = 'general') {
  const { error } = await supabase
    .from('player_accounts')
    .insert({ id: userId, username, user_type: userType, achievements: [], education_progress: {} })
  if (error) {
    console.error('[authEngine] 프로필 생성 오류:', error)
    return null
  }
  return fetchAccount(userId)
}

export async function tryAutoLogin() {
  try {
    localStorage.removeItem(LEGACY_AUTH_KEY)
  } catch {
    // ignore
  }
  if (!supabase) return false

  try {
    const noRemember = localStorage.getItem(NO_REMEMBER_KEY) === '1'
    const alive = sessionStorage.getItem(SESSION_ALIVE_KEY) === '1'
    if (noRemember && !alive) {
      await supabase.auth.signOut()
      return false
    }
  } catch {
    // ignore
  }

  try {
    const { data } = await supabase.auth.getSession()
    const user = data?.session?.user
    if (!user) return false

    const account = await fetchAccount(user.id)
    if (!account) return false

    applyAccount(account)
    return true
  } catch {
    return false
  }
}

async function migrateLegacyAccount(username, password) {
  const legacyHash = legacyHashPassword(password)
  const { data: matches, error: checkError } = await supabase.rpc('check_legacy_login', {
    p_username: username,
    p_hash: legacyHash,
  })
  if (checkError || !matches) return null

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: usernameToEmail(username),
    password,
  })
  if (signUpError || !signUpData?.session) return null

  const { error: claimError } = await supabase.rpc('claim_legacy_account', {
    p_username: username,
    p_hash: legacyHash,
  })
  if (claimError) {
    console.error('[authEngine] 기존 계정 이전 실패:', claimError.message)
    return null
  }

  return fetchAccount(signUpData.session.user.id)
}

export async function signIn(username, password, rememberMe = true) {
  if (!supabase) return { success: false, error: '서버 연결 없음 (게스트 모드)' }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: usernameToEmail(username),
      password,
    })
    if (error) console.error('[authEngine] signIn 오류:', error)

    let account = null
    if (!error && data?.user) {
      account = await fetchAccount(data.user.id)
      if (!account) account = await createProfile(data.user.id, username)
    } else {
      // Supabase Auth 도입 이전에 만든 계정이면 여기서 한 번 옮겨준다.
      account = await migrateLegacyAccount(username, password)
    }

    if (!account) return { success: false, error: '아이디 또는 비밀번호가 틀렸습니다.' }

    setRememberMe(rememberMe)
    applyAccount(account)
    return { success: true, userId: account.id }
  } catch (err) {
    console.error('[authEngine] signIn 예외:', err)
    return { success: false, error: `로그인 중 오류가 발생했습니다. (${err?.message || err})` }
  }
}

export async function signUp(username, password, userType = 'general') {
  if (!supabase) return { success: false, error: '서버 연결 없음 (게스트 모드)' }

  try {
    const { data: taken, error: takenError } = await supabase.rpc('is_username_taken', { p_username: username })
    if (takenError) {
      console.error('[authEngine] is_username_taken 오류:', takenError)
      return { success: false, error: `서버 설정 오류: ${takenError.message} (setup.sql을 실행했는지 확인하세요)` }
    }
    if (taken) return { success: false, error: '이미 사용 중인 아이디입니다.' }

    const { data, error } = await supabase.auth.signUp({
      email: usernameToEmail(username),
      password,
    })

    if (error) {
      console.error('[authEngine] signUp 오류:', error)
      if (/registered|exists/i.test(error.message)) {
        // 예전 가입 시도에서 Auth 계정만 만들어지고 프로필이 없는 경우, 같은 비밀번호면 마저 완성한다.
        const { data: signInData } = await supabase.auth.signInWithPassword({
          email: usernameToEmail(username),
          password,
        })
        if (signInData?.user && !(await fetchAccount(signInData.user.id))) {
          const created = await createProfile(signInData.user.id, username, userType)
          await supabase.auth.signOut()
          if (created) return { success: true, userId: created.id }
        }
        return { success: false, error: '이미 사용 중인 아이디입니다.' }
      }
      return { success: false, error: `회원가입 중 오류가 발생했습니다. (${error.message})` }
    }
    if (!data?.session) {
      return {
        success: false,
        error: '서버에서 이메일 인증이 켜져 있어 가입을 완료할 수 없습니다. 관리자에게 문의하세요.',
      }
    }

    const { error: insertError } = await supabase
      .from('player_accounts')
      .insert({
        id: data.user.id,
        username,
        user_type: userType,
        achievements: [],
        education_progress: {},
      })

    await supabase.auth.signOut()

    if (insertError) {
      console.error('[authEngine] 계정 정보 저장 오류:', insertError)
      return { success: false, error: `계정 정보 저장 중 오류가 발생했습니다. (${insertError.message})` }
    }
    return { success: true, userId: data.user.id }
  } catch (err) {
    console.error('[authEngine] signUp 예외:', err)
    return { success: false, error: `회원가입 중 오류가 발생했습니다. (${err?.message || err})` }
  }
}

export async function signOut() {
  try {
    localStorage.removeItem(NO_REMEMBER_KEY)
    sessionStorage.removeItem(SESSION_ALIVE_KEY)
  } catch {
    // ignore
  }
  if (supabase) await supabase.auth.signOut()
  useGameStore.getState().setPlayerId(null)
  useGameStore.getState().setUserType('general')
}
