import { supabase } from './supabaseClient'
import { useGameStore } from '../store/useGameStore'

// OpenAI 키는 서버(Supabase Edge Function 'ai-advisor')에만 있다.
// 브라우저는 로그인 세션으로 함수를 호출할 뿐, 키를 알지 못한다.
export async function callAdvisorAI({ kind, advisorId, userPrompt }) {
  if (!supabase) return null

  const { data: sessionData } = await supabase.auth.getSession()
  if (!sessionData?.session) return null

  const store = useGameStore.getState()
  const history = (store.aiMessages || []).slice(-10)

  try {
    const { data, error } = await supabase.functions.invoke('ai-advisor', {
      body: { kind, advisorId, userPrompt, history },
    })
    if (error) {
      console.error('AI 어드바이저 오류:', error.message)
      return null
    }

    const responseText = data?.text || null
    if (responseText) {
      const latestStore = useGameStore.getState()
      latestStore.appendAiMessage({ role: 'user', content: userPrompt })
      latestStore.appendAiMessage({ role: 'assistant', content: responseText })
    }
    return responseText
  } catch (err) {
    console.error('AI 어드바이저 호출 실패:', err)
    return null
  }
}
