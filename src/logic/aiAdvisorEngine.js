import { callAdvisorAI } from '../lib/openaiClient'
import { phaseLabel } from '../screens/main/mainHelpers'
import { ADVISORS } from '../constants/advisors'

// AI가 영어 내부 값(contraction, maintain, raider)을 그대로 말하지 않도록 한국어로 바꿔서 넘긴다.
const QUALITY_LABELS = { reduce: '절감', maintain: '유지', upgrade: '고급', custom: '직접 입력' }
const qualityLabel = mode => QUALITY_LABELS[mode] || mode
const advisorName = id => ADVISORS.find(a => a.id === id)?.name || id

// 시스템 프롬프트는 서버(supabase/functions/ai-advisor)에 있다.

export async function generateResultAnalysis(gameState, settlementResult, advisorId) {
  const user = `
이번 달 경영 결과:
- 층수: ${gameState.floor} / 120
- 경기 국면: ${phaseLabel(gameState.econPhase)}
- 시장 점유율: ${((settlementResult.shareAfter || 0) * 100).toFixed(1)}%
- 매출: ${((settlementResult.revenue || 0) / 10000).toFixed(0)}만원
- 순이익: ${((settlementResult.netProfit || 0) / 10000).toFixed(0)}만원
- 판매가: ${(gameState.currentStrategy?.price || 0).toLocaleString()}원
- 발주량: ${(gameState.currentStrategy?.orderAmount || 0).toLocaleString()}개
- 품질: ${gameState.quality}
- 라이벌 자본: ${((gameState.rivalCapital || 0) / 10000).toFixed(0)}만원

위 결과를 분석해줘.`

  return await callAdvisorAI({ kind: 'result', advisorId, userPrompt: user })
}

let strategyDebounceTimer = null

export function requestStrategyAdvice(gameState, callback) {
  if (strategyDebounceTimer) clearTimeout(strategyDebounceTimer)

  strategyDebounceTimer = setTimeout(async () => {
    const price = gameState.currentStrategy?.price || 0
    const cost = gameState.cost || 3000
    const orderAmount = gameState.currentStrategy?.orderAmount || 0
    const qualityMode = gameState.currentStrategy?.qualityMode || 'maintain'

    const user = `
현재 선택한 전략:
- 경기 국면: ${phaseLabel(gameState.econPhase)}
- 설정 가격: ${price.toLocaleString()}원 (원가: ${cost.toLocaleString()}원)
- 발주량: ${orderAmount.toLocaleString()}개
- 품질 모드: ${qualityLabel(qualityMode)}
- 현재 자본: ${((gameState.capital || 0) / 10000).toFixed(0)}만원
- 라이벌 가격: ${(gameState.rivalPrice || 0).toLocaleString()}원

이 전략에 대해 한 줄로만 조언해줘.`

    const result = await callAdvisorAI({
      kind: 'strategy',
      advisorId: gameState.selectedAdvisor,
      userPrompt: user,
    })
    if (result) callback(result)
  }, 1000)
}

export async function generateEndingAnalysis(gameState, resultType) {
  const user = `
플레이어 경영 결과 분석:
- 결과: ${resultType === 'CLEAR' ? '클리어' : '파산'}
- 도달 층수: ${gameState.floor} / 120
- 최종 자본: ${((gameState.capital || 0) / 10000).toFixed(0)}만원
- 총 흑자 턴: ${gameState.stats?.profitTurns || 0}턴
- 총 적자 턴: ${gameState.stats?.lossTurns || 0}턴
- 최고 점유율: ${((gameState.stats?.maxShare || 0) * 100).toFixed(1)}%
- 파산 위기: ${gameState.stats?.bankruptcyCount || 0}회
- 이벤트 성공률: ${gameState.stats?.eventTotalCount > 0
    ? Math.round((gameState.stats.eventSuccessCount / gameState.stats.eventTotalCount) * 100)
    : 0}%
- 선택한 어드바이저: ${advisorName(gameState.selectedAdvisor)}

이 플레이어의 경영 패턴을 분석하고 교육적 피드백을 줘.`

  return await callAdvisorAI({ kind: 'ending', advisorId: gameState.selectedAdvisor, userPrompt: user })
}
