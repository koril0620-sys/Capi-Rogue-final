import { supabase } from './supabaseClient'
import { useGameStore } from '../store/useGameStore'

// OpenAI 키는 서버(Supabase Edge Function 'ai-advisor')에만 있다.
// 브라우저는 로그인 세션으로 함수를 호출할 뿐, 키를 알지 못한다.
// Supabase 대시보드에서 만든 Edge Function의 주소 이름(slug).
// 다른 이름으로 다시 배포하면 Vercel 환경변수 VITE_AI_FUNCTION_NAME으로 바꿀 수 있다.
const AI_FUNCTION_NAME = import.meta.env.VITE_AI_FUNCTION_NAME || 'quick-processor'

export async function callAdvisorAI({ kind, advisorId, userPrompt }) {
  if (!supabase) return null

  const { data: sessionData } = await supabase.auth.getSession()
  if (!sessionData?.session) return null

  const store = useGameStore.getState()
  const history = (store.aiMessages || []).slice(-10)

  try {
    const { data, error } = await supabase.functions.invoke(AI_FUNCTION_NAME, {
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
