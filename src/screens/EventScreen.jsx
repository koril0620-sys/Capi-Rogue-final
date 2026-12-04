import { useEffect, useRef, useState } from 'react'
import { useGameStore } from '../store/useGameStore'
import {
  resolveEventChoice,
  applyEventOutcome,
  getOutcomeCapitalDelta,
  getChoiceOutcomes,
  getGambleComboMultiplier,
} from '../logic/eventEngine'
import { settle } from '../logic/settlementEngine'
import { saveOnFloorEnter } from '../logic/saveEngine'
import { getClearGrade } from '../logic/rewardEngine'
import { saveAchievements } from '../logic/achievementEngine'
import { playBGM, playSFX } from '../logic/audioEngine'
import { getCurrentStage, isBossStage } from '../constants/monopol'
import { scaleExternalEffect } from '../logic/advisorEffects'
import '../styles/event.css'

export default function EventScreen() {
  const gameState = useGameStore(state => state)
  const setCurrentScreen = useGameStore(state => state.setCurrentScreen)
  const [selectedChoice, setSelectedChoice] = useState(null)
  const [result, setResult] = useState(null)
  const choiceResolvingRef = useRef(false)
  const flowResolvingRef = useRef(false)

  const externalEvent = gameState.currentExternalEvent
  const internalEvent = gameState.currentInternalEvent
  const rivalEvent = gameState.currentRivalEvent
  const internalEventOptions = gameState.internalEventOptions
  const externalEffect = externalEvent
    ? scaleExternalEffect(externalEvent.effect, gameState.selectedAdvisor)
    : null

  useEffect(() => {
    playBGM('tension')
  }, [])

  const handleExternalConfirm = () => {
    if (!externalEvent) {
      void proceedAfterEvent()
      return
    }

    const newEffects = [
      ...(gameState.activeEffects || []),
      {
        ...externalEffect,
        remainingTurns: externalEffect.duration || 1,
        source: 'EXTERNAL',
        title: externalEvent.title,
      },
    ]
    useGameStore.setState({ activeEffects: newEffects, currentExternalEvent: null })
    playSFX('event')

    const currentState = useGameStore.getState()
    if (!currentState.currentRivalEvent) {
      void proceedAfterEvent()
    }
  }

  const handleRivalConfirm = () => {
    if (!rivalEvent) {
      void proceedAfterEvent()
      return
    }

    const newEffects = [
      ...(gameState.activeEffects || []),
      {
        ...rivalEvent.effect,
        remainingTurns: rivalEvent.effect.duration || 1,
        source: 'RIVAL',
        title: rivalEvent.title,
      },
    ]

    useGameStore.setState(state => ({
      activeEffects: newEffects,
      currentRivalEvent: null,
      stats: {
        ...(state.stats || {}),
        rivalEventCount: (state.stats?.rivalEventCount || 0) + 1,
      },
    }))
    playSFX('event')

    void proceedAfterEvent()
  }

  const handleChoiceSelect = (choice) => {
    if (choiceResolvingRef.current) return
    choiceResolvingRef.current = true
    playSFX('click')
    setSelectedChoice(choice.id)
    setTimeout(() => {
      handleChoiceConfirmWithChoice(choice)
    }, 200)
  }

  const handleChoiceConfirmWithChoice = (choice) => {
    if (!choice || !internalEvent) return
    const { outcome, isSuccess, gambleStreak } = resolveEventChoice(choice, gameState, gameState.selectedAdvisor)
    setResult({ choice, outcome: { ...outcome, shownDelta: getOutcomeCapitalDelta(outcome, gameState.capital) } })
    applyOutcome(outcome)

    useGameStore.setState(state => ({
      stats: {
        ...(state.stats || {}),
        eventTotalCount: (state.stats?.eventTotalCount || 0) + 1,
        eventSuccessCount: isSuccess
          ? (state.stats?.eventSuccessCount || 0) + 1
          : state.stats?.eventSuccessCount || 0,
        gambleStreak,
        maxGambleStreak: Math.max(state.stats?.maxGambleStreak || 0, gambleStreak),
        absurdStreak: choice.type === 'ABSURD' && isSuccess
          ? (state.stats?.absurdStreak || 0) + 1
          : 0,
        gambleFailSafeRecover: choice.type === 'GAMBLE' && !isSuccess
          ? (state.stats?.gambleFailSafeRecover || 0) + 1
          : state.stats?.gambleFailSafeRecover || 0,
      },
    }))

    playSFX(
      typeof outcome.capitalChange === 'string' && outcome.capitalChange.startsWith('+')
        ? 'profit'
        : 'loss',
    )
  }

  const applyOutcome = (outcome) => {
    const updates = applyEventOutcome(gameState, outcome)
    useGameStore.setState({ ...updates, currentInternalEvent: null })
  }

  const proceedAfterEvent = async () => {
    if (flowResolvingRef.current) return
    flowResolvingRef.current = true

    const currentState = useGameStore.getState()
    const pendingNextFloor = currentState.pendingNextFloor

    if (!pendingNextFloor) {
      useGameStore.setState({
        currentExternalEvent: null,
        currentInternalEvent: null,
        currentRivalEvent: null,
        pendingNextFloor: null,
      })
      setCurrentScreen('main')
      return
    }

    const nextFloor = pendingNextFloor
    const saveState = {
      ...currentState,
      floor: nextFloor,
      pendingNextFloor: null,
      currentExternalEvent: null,
      currentInternalEvent: null,
      currentRivalEvent: null,
    }

    useGameStore.setState({
      pendingNextFloor: null,
      currentExternalEvent: null,
      currentInternalEvent: null,
      currentRivalEvent: null,
    })

    if (nextFloor > 120) {
      const grade = getClearGrade(currentState)
      useGameStore.setState({ clearGrade: grade, isClear: true })
      setCurrentScreen('ending')
      return
    }

    if (isBossStage(nextFloor)) {
      useGameStore.getState().setFloor(nextFloor)
      await saveOnFloorEnter(saveState)
      setCurrentScreen('boss')
      return
    }

    if (nextFloor % 20 === 0 || nextFloor % 10 === 0 || nextFloor % 5 === 0) {
      useGameStore.getState().setFloor(nextFloor)
      await saveOnFloorEnter(saveState)
      setCurrentScreen('reward')
      return
    }

    useGameStore.getState().setFloor(nextFloor)
    await saveOnFloorEnter(saveState)
    setCurrentScreen('main')
  }

  const completeEventFlow = async () => {
    choiceResolvingRef.current = false
    if (flowResolvingRef.current) return

    const currentState = useGameStore.getState()
    if (currentState.pendingNextFloor) {
      void proceedAfterEvent()
      return
    }

    flowResolvingRef.current = true

    try {
      const { updatedState, settlementResult } = settle(currentState)

      useGameStore.setState({
        ...updatedState,
        lastSettlementResult: settlementResult,
        currentExternalEvent: null,
        currentInternalEvent: null,
        currentRivalEvent: null,
        pendingNextFloor: null,
        playerShareHistory: [
          ...(currentState.playerShareHistory || []),
          settlementResult.shareAfter || 0,
        ],
        revenueHistory: [
          ...(currentState.revenueHistory || []).slice(-9),
          settlementResult.revenue || 0,
        ],
        profitHistory: [
          ...(currentState.profitHistory || []).slice(-9),
          settlementResult.netProfit || 0,
        ],
        capitalHistory: [
          ...(currentState.capitalHistory || []).slice(-9),
          updatedState.capital,
        ],
      })

      try {
        if (settlementResult.newlyUnlocked?.length > 0 && currentState.playerId) {
          await saveAchievements(currentState.playerId, settlementResult.newlyUnlocked)
          useGameStore.setState({ newAchievements: settlementResult.newlyUnlocked })
        }
      } catch (error) {
        console.error('achievement save failed:', error)
      }

      if (settlementResult.isGameOver) {
        setCurrentScreen('gameOver')
        return
      }

      if (settlementResult.bossClear) {
        setCurrentScreen('ending')
        return
      }

      setTimeout(() => setCurrentScreen('result'), 0)
    } catch (error) {
      console.error('settlement failed:', error)
      setTimeout(() => setCurrentScreen('result'), 0)
    }
  }

  useEffect(() => {
    if (!externalEvent && !rivalEvent && !internalEvent && !result && !choiceResolvingRef.current) {
      void completeEventFlow()
    }
  })

  if (externalEvent && !result) {
    return (
      <div className="cr2-event-screen">
        <div
          className="cr2-event-bg"
          style={{ backgroundImage: `url(${externalEvent.backgroundImage})` }}
        />
        <div className="cr2-event-card cr2-event-external">
          <div className="cr2-event-badge cr2-badge-external">외부 이벤트</div>
          <div className="cr2-event-title">{externalEvent.title}</div>
          <div className="cr2-event-desc">{externalEvent.description}</div>
          <div className="cr2-event-effect">
            {formatEffect(externalEffect)}
            {externalEffect !== externalEvent.effect && ' (Gambler ×1.3)'}
          </div>
          <button className="cr2-btn cr2-event-confirm-btn" onClick={handleExternalConfirm}>
            확인
          </button>
        </div>
      </div>
    )
  }

  if (rivalEvent && !result) {
    return (
      <div className="cr2-event-screen">
        <div
          className="cr2-event-card cr2-event-external"
          style={{ borderColor: 'var(--cr2-red)' }}
        >
          <div className="cr2-event-badge" style={{ color: 'var(--cr2-red)' }}>
            MONOPOL 이벤트
          </div>
          <div className="cr2-event-title" style={{ color: 'var(--cr2-red)' }}>
            {rivalEvent.title}
          </div>
          <div className="cr2-event-desc">
            {rivalEvent.description.replace(
              '{rivalName}',
              getCurrentStage(gameState.floor)?.rivalName || '라이벌',
            )}
          </div>
          <div className="cr2-event-effect">
            {formatRivalEffect(rivalEvent.effect)}
          </div>
          <button
            className="cr2-btn cr2-event-confirm-btn"
            style={{ borderColor: 'var(--cr2-red)', color: 'var(--cr2-red)' }}
            onClick={handleRivalConfirm}
          >
            확인
          </button>
        </div>
      </div>
    )
  }

  if (internalEvent && internalEventOptions && !result) {
    return (
      <div className="cr2-event-screen">
        <div className="cr2-event-card cr2-event-internal">
          <div className="cr2-event-badge cr2-badge-internal">GAMBLER 특권</div>
          <div className="cr2-event-title">이번 달 사건을 고르세요</div>
          <div className="cr2-event-desc">The Gambler는 카드 2장 중 하나를 골라 승부합니다.</div>
          <div className="cr2-event-choices">
            {internalEventOptions.map(option => (
              <div
                key={option.id}
                className="cr2-event-choice cr2-event-pick"
                onClick={() => {
                  playSFX('click')
                  useGameStore.setState({ currentInternalEvent: option, internalEventOptions: null })
                }}
              >
                <div className="cr2-choice-header">
                  <span className="cr2-choice-label">{getCategoryLabel(option.category)}</span>
                </div>
                <div className="cr2-choice-desc">
                  <b>{option.title}</b> · {option.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (internalEvent && !result) {
    return (
      <div className="cr2-event-screen">
        <div className="cr2-event-card cr2-event-internal">
          <div className="cr2-event-badge cr2-badge-internal">
            {getCategoryLabel(internalEvent.category)}
          </div>
          <div className="cr2-event-title">{internalEvent.title}</div>
          <div className="cr2-event-desc">{internalEvent.description}</div>

          <div className="cr2-event-choices">
            {internalEvent.choices.map(choice => (
              <div
                key={choice.id}
                className={`cr2-event-choice cr2-choice-${choice.type.toLowerCase()} ${selectedChoice === choice.id ? 'cr2-selected' : ''}`}
                onClick={() => handleChoiceSelect(choice)}
              >
                <div className="cr2-choice-header">
                  <span className="cr2-choice-label">
                    {choice.id}. {getChoiceTypeLabel(choice.type)}
                  </span>
                  <span className="cr2-choice-prob">
                    {getChoiceProb(choice, gameState.selectedAdvisor)}
                    {(choice.type === 'GAMBLE' || choice.type === 'ABSURD') && (gameState.stats?.gambleStreak || 0) > 0 && (
                      <> · 🔥 콤보 ×{getGambleComboMultiplier(gameState.stats.gambleStreak)}</>
                    )}
                  </span>
                </div>
                <div className="cr2-choice-desc">{choice.label}</div>
              </div>
            ))}
          </div>

        </div>
      </div>
    )
  }

  if (result) {
    return (
      <div className="cr2-event-screen">
        <div className="cr2-event-card cr2-event-result">
          <div className="cr2-event-title">결과</div>
          <div className={`cr2-event-result-text ${getResultType(result.outcome)}`}>
            {formatOutcome(result.outcome, gameState.capital)}
          </div>
          <button className="cr2-btn cr2-event-confirm-btn" onClick={completeEventFlow}>
            계속
          </button>
        </div>
      </div>
    )
  }

  return null
}

function formatEffect(effect) {
  const lines = []
  if (effect.forcePhase) lines.push(`경기 국면 → ${phaseKorean(effect.forcePhase)}`)
  if (effect.demandMultiplier) lines.push(`수요 ${effect.demandMultiplier > 1 ? '+' : ''}${((effect.demandMultiplier - 1) * 100).toFixed(0)}%`)
  if (effect.costMultiplier) lines.push(`원가 ${effect.costMultiplier > 1 ? '+' : ''}${((effect.costMultiplier - 1) * 100).toFixed(0)}%`)
  if (effect.interestRateChange) lines.push(`이자율 ${effect.interestRateChange > 0 ? '+' : ''}${(effect.interestRateChange * 100).toFixed(1)}%p`)
  if (effect.duration) lines.push(`지속: ${effect.duration}턴`)
  return lines.join(' / ')
}

function formatRivalEffect(effect) {
  const lines = []
  if (effect.rivalPriceMultiplier) lines.push(`라이벌 가격 ${((effect.rivalPriceMultiplier - 1) * 100).toFixed(0)}%`)
  if (effect.rivalAwarenessBoost) lines.push(`라이벌 인지도 +${effect.rivalAwarenessBoost}%`)
  if (effect.rivalQualityBoost) lines.push(`라이벌 품질 +${effect.rivalQualityBoost}`)
  if (effect.demandMultiplier) lines.push(`수요 ${((effect.demandMultiplier - 1) * 100).toFixed(0)}%`)
  if (effect.costMultiplier) {
    const pct = ((effect.costMultiplier - 1) * 100).toFixed(0)
    lines.push(`원가 ${pct > 0 ? '+' : ''}${pct}%`)
  }
  if (effect.duration) lines.push(`${effect.duration}턴 지속`)
  return lines.join(' / ')
}

function formatOutcome(outcome, capital) {
  const lines = []
  if (outcome.gambleCombo) {
    lines.push(`🔥 도박 ${outcome.gambleCombo}연속 성공! 보상 ×${outcome.capitalMultiplier}`)
  }
  if (outcome.capitalChange) {
    const delta = outcome.shownDelta ?? getOutcomeCapitalDelta(outcome, capital)
    lines.push(`자본 ${delta > 0 ? '+' : ''}${(delta / 10000).toFixed(0)}만원`)
  }
  if (outcome.healthChange) lines.push(`체력 ${outcome.healthChange > 0 ? '+' : ''}${outcome.healthChange}`)
  if (outcome.qualityChange) lines.push(`품질 ${outcome.qualityChange > 0 ? '+' : ''}${outcome.qualityChange}`)
  if (outcome.brandChange) lines.push(`브랜드 ${outcome.brandChange > 0 ? '+' : ''}${outcome.brandChange}`)
  if (outcome.creditChange) lines.push(`신용점수 ${outcome.creditChange > 0 ? '+' : ''}${outcome.creditChange}`)
  if (outcome.awarenessChange) lines.push(`인지도 ${outcome.awarenessChange > 0 ? '+' : ''}${outcome.awarenessChange}`)
  if (outcome.orderCapChange) lines.push(`최대 발주 ${outcome.orderCapChange > 0 ? '+' : ''}${outcome.orderCapChange}개`)
  if (outcome.costReduction) lines.push(`원가 절감 +${(outcome.costReduction * 100).toFixed(1)}%`)
  if (outcome.chainEventId) lines.push('⚠ 다음 달 후속 사건 발생')
  return lines.length > 0 ? lines.join(' / ') : '변화 없음'
}

function getResultType(outcome) {
  if (typeof outcome.capitalChange !== 'string') return 'cr2-neutral'
  return outcome.capitalChange.startsWith('+') ? 'cr2-positive' : 'cr2-negative'
}

function getCategoryLabel(category) {
  const map = {
    PRODUCTION: '생산/품질',
    HR: '인사/조직',
    MARKETING: '마케팅/브랜드',
    FINANCE: '재무/기회',
    MARKET: '시장/수요',
    PR: '평판/사회',
  }
  return map[category] || category
}

function getChoiceTypeLabel(type) {
  const map = { SAFE: '안전', NORMAL: '일반', GAMBLE: '도박', ABSURD: '말도안됨' }
  return map[type] || type
}

function getChoiceProb(choice, advisorId) {
  const outcomes = getChoiceOutcomes(choice, advisorId)
  if (!Array.isArray(outcomes)) return '확정'
  const pct = prob => `${Math.round(prob * 100)}%`
  if (choice.type === 'ABSURD' && outcomes.length >= 3) {
    return `대박 ${pct(outcomes[0].prob)} / 보통 ${pct(outcomes[1].prob)} / 손해 ${pct(outcomes.slice(2).reduce((a, o) => a + o.prob, 0))}`
  }
  return `성공 ${pct(outcomes[0].prob)} / 실패 ${pct(1 - outcomes[0].prob)}`
}

function phaseKorean(phase) {
  const map = { boom: '호황', growth: '성장', stable: '안정', contraction: '위축', recession: '불황' }
  return map[phase] || phase
}
