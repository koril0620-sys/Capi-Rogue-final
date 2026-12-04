import { useState } from 'react'
import { useGameStore } from '../../store/useGameStore'
import { getMarketingLimit, updateAwareness } from '../../logic/brandQualityEngine'
import { getSuccessRate, QUALITY_UPGRADE, COST_REDUCTION } from '../../logic/factoryEngine'
import { getGrade, getLoanLimit } from '../../logic/creditEngine'
import { takeLoan, repayLoan, extendLoan } from '../../logic/loanEngine'
import { LOAN_TYPES } from '../../constants/creditScore'
import { playSFX } from '../../logic/audioEngine'

export function OperationTab({ gameState, setCurrentStrategy, setFactoryAction }) {
  const [subTab, setSubTab] = useState('factory')

  return (
    <div className="cr2-panel-content">
      <div className="cr2-panel-title">운영</div>
      <div className="cr2-panel-desc">이번 달의 설비 투자, 은행 거래, 마케팅을 정합니다.</div>

      <div className="cr2-operation-info">
        <div>예상 품질 {gameState.quality} &nbsp; 예상 원가 {gameState.cost?.toLocaleString()}원</div>
        <div>예상 부채 {(gameState.debt || 0).toLocaleString()}원</div>
      </div>

      <div className="cr2-subtab-bar">
        {['factory', 'bank', 'marketing'].map(tab => (
          <button
            key={tab}
            className={`cr2-subtab ${subTab === tab ? 'cr2-subtab-active' : ''}`}
            onClick={() => {
              setSubTab(tab)
              playSFX('click')
            }}
          >
            {tab === 'factory' ? '공장 관리' : tab === 'bank' ? '은행 업무' : '마케팅'}
          </button>
        ))}
      </div>

      {subTab === 'factory' && (
        <FactorySection
          gameState={gameState}
          setFactoryAction={setFactoryAction}
        />
      )}
      {subTab === 'bank' && (
        <BankSection gameState={gameState} />
      )}
      {subTab === 'marketing' && (
        <MarketingSection gameState={gameState} setCurrentStrategy={setCurrentStrategy} />
      )}
    </div>
  )
}

export function FactorySection({ gameState, setFactoryAction }) {
  const factoryAction = gameState.factoryActionThisTurn

  const qualityRate = getSuccessRate(
    QUALITY_UPGRADE.baseSuccessRate,
    gameState.qualityUpgradeCount || 0,
    gameState.factoryFailStreak || 0,
  )
  const costRate = getSuccessRate(
    COST_REDUCTION.baseSuccessRate,
    gameState.costReductionCount || 0,
    gameState.costReductionFailStreak || 0,
  )

  const getRateColor = (rate) => {
    if (rate >= 0.7) return 'var(--cr2-lime)'
    if (rate >= 0.4) return 'var(--cr2-gold)'
    return 'var(--cr2-red)'
  }

  if (factoryAction) {
    return (
      <div className="cr2-factory-reserved">
        <div className="cr2-factory-reserved-label">
          ✅ 이번 달 공장 작업 예약됨
        </div>
        <div className="cr2-factory-reserved-type">
          {factoryAction.type === 'quality' ? '품질 강화' : '원가 절감'} · 50만원
        </div>
        <button
          className="cr2-btn cr2-btn-ghost"
          onClick={() => {
            useGameStore.getState().setFactoryAction(null)
            playSFX('click')
          }}
        >
          취소
        </button>
      </div>
    )
  }

  return (
    <div className="cr2-factory-section">
      <div className="cr2-factory-current">
        현재 품질: {gameState.quality} &nbsp; 현재 원가: {gameState.cost?.toLocaleString()}원/개
        <br />
        누적 원가 절감: {((gameState.costReductionTotal || 0) * 100).toFixed(1)}% / 40%
      </div>

      <div
        className="cr2-factory-option"
        onClick={() => {
          if (gameState.capital < 500000) return
          setFactoryAction({ type: 'quality' })
          playSFX('click')
        }}
        style={{ opacity: gameState.capital < 500000 ? 0.4 : 1 }}
      >
        <div className="cr2-factory-option-title">품질 강화</div>
        <div>비용: 500,000원</div>
        <div>예상: +{QUALITY_UPGRADE.minGain} ~ +{QUALITY_UPGRADE.maxGain}</div>
        <div style={{ color: getRateColor(qualityRate) }}>
          성공 확률: {Math.round(qualityRate * 100)}%
          {gameState.factoryFailStreak > 0 && (
            <span className="cr2-negative">
              &nbsp;(연속 실패 {gameState.factoryFailStreak}회 +{gameState.factoryFailStreak * 10}%)
            </span>
          )}
        </div>
        {gameState.capital < 500000 && <div className="cr2-negative">자본 부족</div>}
      </div>

      <div
        className="cr2-factory-option"
        onClick={() => {
          if (gameState.capital < 500000) return
          if ((gameState.costReductionTotal || 0) >= 0.40) return
          setFactoryAction({ type: 'cost' })
          playSFX('click')
        }}
        style={{
          opacity: gameState.capital < 500000 || (gameState.costReductionTotal || 0) >= 0.40 ? 0.4 : 1,
        }}
      >
        <div className="cr2-factory-option-title">원가 절감</div>
        <div>비용: 500,000원</div>
        <div>예상: -{(COST_REDUCTION.minGain * 100).toFixed(0)}% ~ -{(COST_REDUCTION.maxGain * 100).toFixed(0)}%</div>
        <div style={{ color: getRateColor(costRate) }}>
          성공 확률: {Math.round(costRate * 100)}%
          {gameState.costReductionFailStreak > 0 && (
            <span className="cr2-negative">
              &nbsp;(연속 실패 {gameState.costReductionFailStreak}회)
            </span>
          )}
        </div>
        {(gameState.costReductionTotal || 0) >= 0.40 && (
          <div className="cr2-lime">최대 원가 절감 달성</div>
        )}
        {gameState.capital < 500000 && <div className="cr2-negative">자본 부족</div>}
      </div>

      <button
        className="cr2-btn cr2-btn-ghost"
        onClick={() => playSFX('click')}
      >
        건너뛰기
      </button>
    </div>
  )
}

export function BankSection({ gameState }) {
  const [toastMessage, setToastMessage] = useState(null)
  const grade = getGrade(gameState.creditScore)
  const loanLimit = getLoanLimit(gameState.creditScore, gameState.capital)
  const loans = gameState.loans || []
  const hasLoan = typeId => loans.some(loan => (loan.typeId || loan.type) === typeId)
  const isMaxLoans = loans.length >= 3

  const handleTakeLoan = (loanTypeId) => {
    const result = takeLoan(loanTypeId, useGameStore.getState())
    if (!result.success) {
      setToastMessage(result.reason || result.error || '대출 신청에 실패했습니다.')
      return
    }

    setToastMessage(null)
    useGameStore.setState(state => ({
      capital: state.capital + result.newLoan.principal,
      debt: state.debt + result.newLoan.principal,
      loans: [...(state.loans || []), result.newLoan],
    }))
    playSFX('click')
  }

  const handleRepayLoan = (loanId) => {
    const result = repayLoan(loanId, gameState)
    if (result.success) {
      useGameStore.setState(state => ({
        capital: result.newCapital,
        debt: result.newDebt,
        loans: result.newLoans,
        stats: result.statsUpdate
          ? { ...(state.stats || {}), ...result.statsUpdate }
          : state.stats,
      }))
      playSFX('click')
    }
  }

  const handleExtendLoan = (loanId) => {
    const result = extendLoan(loanId, gameState)
    if (result.success) {
      useGameStore.setState({ loans: result.newLoans })
      playSFX('click')
    }
  }

  return (
    <div className="cr2-bank-section">
      {toastMessage && (
        <div
          style={{
            fontSize: '10px',
            color: 'var(--cr2-red)',
            marginBottom: '6px',
            padding: '4px 8px',
            border: '1px solid var(--cr2-red)',
            background: 'rgba(220,20,60,0.1)',
          }}
          onClick={() => setToastMessage(null)}
        >
          {toastMessage}
        </div>
      )}

      <div className="cr2-bank-grade">
        신용등급 <span style={{ color: getGradeColor(grade) }}>{grade}</span>
        ({gameState.creditScore}점)
      </div>

      {loans.length > 0 && (
        <div className="cr2-loan-list">
          <div className="cr2-loan-list-title">현재 대출</div>
          {loans.map(loan => (
            <div key={loan.id} className="cr2-loan-item">
              <div className="cr2-loan-type">{LOAN_TYPES.find(type => type.id === (loan.typeId || loan.type))?.label}</div>
              <div>원금 {(loan.principal / 10000).toFixed(0)}만원</div>
              <div className={loan.remainingTurns <= 1 ? 'cr2-negative cr2-blink' : loan.remainingTurns <= 3 ? 'cr2-gold' : ''}>
                ⏳ 만기 {loan.remainingTurns}턴 후
              </div>
              <div className="cr2-loan-btns">
                <button
                  className="cr2-btn cr2-btn-small"
                  onClick={() => handleRepayLoan(loan.id)}
                >
                  상환
                </button>
                <button
                  className="cr2-btn cr2-btn-small"
                  onClick={() => handleExtendLoan(loan.id)}
                >
                  연장
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {grade !== 'D' && (
        <div className="cr2-loan-new">
          <div className="cr2-loan-limit">대출 한도: {(loanLimit / 10000).toFixed(0)}만원</div>
          <div className="cr2-loan-new-btns">
            {LOAN_TYPES.map(loanType => (
              <div
                key={loanType.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <button
                  className="cr2-btn cr2-btn-small"
                  disabled={hasLoan(loanType.id) || isMaxLoans}
                  onClick={() => handleTakeLoan(loanType.id)}
                >
                  {loanType.label.replace(' 대출', '')}
                </button>
                {hasLoan(loanType.id) && (
                  <div style={{ fontSize: '9px', color: 'var(--cr2-gray)', marginTop: '2px' }}>
                    보유 중
                  </div>
                )}
                {!hasLoan(loanType.id) && isMaxLoans && (
                  <div style={{ fontSize: '9px', color: 'var(--cr2-gray)', marginTop: '2px' }}>
                    한도 초과
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {grade === 'D' && (
        <div className="cr2-negative">신용등급 D — 대출 불가</div>
      )}
    </div>
  )
}

export function MarketingSection({ gameState, setCurrentStrategy }) {
  const [budget, setBudget] = useState(0)
  const [marketingError, setMarketingError] = useState('')
  const limit = getMarketingLimit(gameState.capital, gameState.settings?.marketingLimitMode || 'ratio')

  const validateMarketing = (raw) => {
    const val = parseInt(raw, 10)
    if (isNaN(val)) return '숫자만 입력하세요.'
    if (val < 0) return '0원 이상 입력하세요.'
    if (val > limit) return `한도(${(limit / 10000).toFixed(0)}만원) 초과입니다.`
    if (val > gameState.capital) return '보유 자본보다 많습니다.'
    return ''
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ fontSize: '9px', color: 'var(--cr2-gray)' }}>
        한도: <span style={{ color: 'var(--cr2-lime)' }}>{(limit / 10000).toFixed(0)}만원</span>
        <span style={{ color: 'var(--cr2-gray)' }}> (자본 × 0.3)</span>
      </div>

      <input
        type="number"
        value={budget || ''}
        placeholder="마케팅 투자금 입력"
        onChange={event => {
          const raw = event.target.value
          const err = validateMarketing(raw)
          setMarketingError(err)
          if (!err) {
            const val = Math.min(parseInt(raw, 10) || 0, limit)
            setBudget(val)
            setCurrentStrategy({ marketingBudget: val })
          }
        }}
        style={{
          width: '100%',
          background: marketingError ? 'rgba(220,20,60,0.08)' : 'rgba(0,0,0,0.5)',
          border: `1px solid ${marketingError ? 'var(--cr2-red)' : 'rgba(0,170,0,0.4)'}`,
          color: 'var(--cr2-white)',
          padding: '6px 10px',
          fontFamily: "'Press Start 2P', 'Noto Sans KR', monospace",
          fontSize: '9px',
          boxSizing: 'border-box',
        }}
      />

      {marketingError && (
        <div style={{
          fontSize: '8px',
          color: 'var(--cr2-red)',
          fontFamily: "'Noto Sans KR', sans-serif",
        }}>
          ⚠️ {marketingError}
        </div>
      )}

      {!marketingError && budget > 0 && (
        <div style={{ fontSize: '8px', color: 'var(--cr2-gold)' }}>
          예상 인지도: {updateAwareness(gameState.awareness, budget, gameState.brand).toFixed(1)}%
          <span style={{ color: 'var(--cr2-gray)' }}>
            &nbsp;(현재 {gameState.awareness?.toFixed(1)}%)
          </span>
        </div>
      )}
    </div>
  )
}

function getGradeColor(grade) {
  const colors = { A: '#00FF41', B: '#FFD700', C: '#FF8800', D: '#DC143C' }
  return colors[grade] || '#888'
}
