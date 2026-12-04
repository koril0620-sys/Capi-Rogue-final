// 캐피로그 AI 어드바이저 프록시
// OpenAI 키를 브라우저에 노출하지 않기 위해 서버(Supabase Edge Function)에서 호출한다.
//   배포: supabase functions deploy ai-advisor
//   키 설정: supabase secrets set OPENAI_API_KEY=sk-...
import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const CURRICULUM = '경제 개념은 2022 개정 교육과정 고등학교 경제 교과서 용어를 사용합니다.'

const ADVISOR_PROMPTS: Record<string, string> = {
  raider: `당신은 공격적인 경영 전략가 The Raider입니다.
짧고 강렬하게 조언합니다. 항상 공격적 확장을 권합니다.
반말로 말하고 2~3문장으로만 답합니다.
${CURRICULUM}`,
  guardian: `당신은 안정적인 경영 전략가 The Guardian입니다.
리스크 관리를 최우선으로 생각합니다.
정중하게 말하고 2~3문장으로만 답합니다.
${CURRICULUM}`,
  analyst: `당신은 데이터 분석가 The Analyst입니다.
숫자와 데이터 기반으로 냉철하게 분석합니다.
존댓말로 말하고 2~3문장으로만 답합니다.
${CURRICULUM}`,
  gambler: `당신은 도박사 The Gambler입니다.
항상 고위험 고수익 전략을 권합니다.
흥분된 톤으로 말하고 2~3문장으로만 답합니다.
${CURRICULUM}`,
}

const ENDING_PROMPT = `당신은 경제 교육 전문가입니다.
고등학생의 경영 시뮬레이션 결과를 분석하고
교육적 피드백을 제공합니다.
친근하고 격려하는 톤으로 4~5문장으로 답합니다.
2022 개정 교육과정 고등학교 경제 교과서 용어와 개념을 활용해서
플레이어가 어떤 경제 개념을 잘 활용했는지 또는 놓쳤는지 설명합니다.
게임 경영 분석과 무관한 요청에는 답하지 않습니다.`

const MAX_PROMPT_CHARS = 1500
const MAX_HISTORY = 10
const MAX_HISTORY_CHARS = 800

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const apiKey = Deno.env.get('OPENAI_API_KEY')
  if (!apiKey) return json({ error: 'OPENAI_API_KEY not configured' }, 500)

  // 로그인한 플레이어만 사용할 수 있게 한다.
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } },
  )
  const { data: userData } = await supabase.auth.getUser()
  if (!userData?.user) return json({ error: 'login required' }, 401)

  let body: { kind?: string; advisorId?: string; userPrompt?: string; history?: unknown[] }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'invalid json' }, 400)
  }

  const systemPrompt = body.kind === 'ending'
    ? ENDING_PROMPT
    : ADVISOR_PROMPTS[body.advisorId ?? ''] ?? ADVISOR_PROMPTS.analyst

  const userPrompt = String(body.userPrompt ?? '').slice(0, MAX_PROMPT_CHARS)
  if (!userPrompt.trim()) return json({ error: 'empty prompt' }, 400)

  const history = (Array.isArray(body.history) ? body.history : [])
    .slice(-MAX_HISTORY)
    .filter((m): m is { role: string; content: string } =>
      !!m && typeof m === 'object'
      && ['user', 'assistant'].includes((m as { role?: string }).role ?? '')
      && typeof (m as { content?: unknown }).content === 'string')
    .map(m => ({ role: m.role, content: m.content.slice(0, MAX_HISTORY_CHARS) }))

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o-mini',
      max_tokens: 300,
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: userPrompt },
      ],
    }),
  })

  if (!response.ok) return json({ error: `openai ${response.status}` }, 502)

  const data = await response.json()
  return json({ text: data.choices?.[0]?.message?.content ?? null })
})
