import { useState } from 'react'
import { getCurrentStage } from '../../constants/monopol'
import { RIVALS } from '../../constants/rivals'

export function RivalTab({ gameState }) {
  const stage = getCurrentStage(gameState.floor)
  const [selectedRivalIdx, setSelectedRivalIdx] = useState(0)
  const rivals = gameState.rivals?.length > 0 ? gameState.rivals : []
  const selectedRival = rivals[selectedRivalIdx] || rivals[0]

  if (!stage) {
    return (
      <div className="cr2-panel-content">
        <div className="cr2-panel-title">라이벌</div>
        <div className="cr2-rival-tab-empty cr2-gray">
          현재 구간에 라이벌이 없습니다.
        </div>
      </div>
    )
  }

  const displayedRival = selectedRival || {
    id: stage.rival,
    name: stage.rivalName,
    company: stage.company,
    tier: stage.tier,
    capital: gameState.rivalCapital,
    initialCapital: gameState.rivalInitialCapital,
    netProfit: gameState.rivalNetProfit,
    consecutiveLoss: gameState.rivalConsecutiveLoss,
  }
  const capital = displayedRival?.capital || 0
  const initialCapital = displayedRival?.initialCapital || 0
  const capitalRatio = initialCapital > 0
    ? Math.max(0, Math.min(1, capital / initialCapital))
    : capital > 0 ? 1 : 0
  const capitalColor = capital < 0
    ? 'var(--cr2-red)'
    : capitalRatio > 0.5
      ? 'var(--cr2-lime)'
      : capitalRatio > 0.25
        ? 'orange'
        : 'var(--cr2-red)'
  const capitalDisplay = (capital / 10000).toFixed(0)

  return (
    <div className="cr2-panel-content">
      <div className="cr2-panel-title" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '8px',
      }}>
        <span>라이벌 정보</span>
        {rivals.length > 1 && (
          <select
            value={selectedRivalIdx}
            onChange={event => setSelectedRivalIdx(Number(event.target.value))}
            style={{
              background: '#0A0A0F',
              border: '1px solid var(--cr2-red)',
              color: 'var(--cr2-white)',
              fontSize: '9px',
              padding: '2px 4px',
            }}
          >
            {rivals.map((rival, idx) => (
              <option key={rival.id || idx} value={idx}>
                {rival.name || `라이벌 ${idx + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="cr2-rival-tab-profile">
        <img
          src={getRivalProfileImage(displayedRival.rivalId || displayedRival.rival || displayedRival.id || stage.rival)}
          alt={displayedRival.name || stage.rivalName}
          className="cr2-rival-tab-img"
        />
        <div className="cr2-rival-tab-info">
          <div className="cr2-rival-tab-name cr2-negative">{displayedRival.name || stage.rivalName}</div>
          <div className="cr2-rival-tab-company cr2-gray">{displayedRival.company || stage.company}</div>
          <div className="cr2-rival-tab-tier" style={{ color: getTierColor(displayedRival.tier || stage.tier) }}>
            [{displayedRival.tier || stage.tier}] MONOPOL
          </div>
        </div>
      </div>

      <div className="cr2-rival-tab-section">
        <div className="cr2-rival-tab-section-title">자본 현황</div>
        <div style={{ marginBottom: '8px' }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '9px',
            color: 'var(--cr2-gray)',
            marginBottom: '3px',
          }}>
            <span>자본</span>
            <span style={{ color: capitalColor }}>
              {capital >= 0 ? '' : ''}{capitalDisplay}만원
            </span>
          </div>
          <div style={{
            width: '100%',
            height: '6px',
            background: 'rgba(255,255,255,0.1)',
            borderRadius: '2px',
          }}>
            <div style={{
              width: `${capitalRatio * 100}%`,
              height: '100%',
              background: capitalColor,
              borderRadius: '2px',
              transition: 'width 0.3s ease',
            }} />
          </div>
        </div>
        {(displayedRival?.netProfit || 0) !== 0 && (
          <div className="cr2-rival-tab-cap-info">
            <span className={(displayedRival?.netProfit || 0) < 0 ? 'cr2-positive' : 'cr2-negative'}>
              이번달 {(displayedRival?.netProfit || 0) < 0 ? '▼' : '▲'}
              {Math.abs((displayedRival?.netProfit || 0) / 10000).toFixed(0)}만원
            </span>
          </div>
        )}
        {displayedRival?.consecutiveLoss >= 2 && (
          <div style={{ fontSize: '9px', color: 'var(--cr2-red)' }}>
            ⚠️ 파산압박 {displayedRival.consecutiveLoss}턴 유지중
          </div>
        )}
      </div>

      {gameState.selectedAdvisor === 'analyst' && (
        <div className="cr2-rival-tab-section">
          <div className="cr2-rival-tab-section-title" style={{ color: '#4488FF' }}>🔍 Analyst 정보</div>
          <div style={{ fontSize: 9, lineHeight: 1.6 }}>
            <div>판매가 {(displayedRival.price || gameState.rivalPrice || 0).toLocaleString()}원 · 품질 {displayedRival.quality || gameState.rivalQuality || '-'}</div>
            <div>지난달 발주 {(displayedRival.orderAmount ?? gameState.rivalOrderAmount ?? 0).toLocaleString()}개</div>
            <div>지난달 점유율 {Math.round((1 - ((gameState.playerShareHistory || []).at(-1) ?? 0)) * 100)}% (라이벌 합계)</div>
            <div>연속 적자 {displayedRival.consecutiveLoss || 0}턴</div>
          </div>
        </div>
      )}

      <div className="cr2-rival-tab-section">
        <div className="cr2-rival-tab-section-title">특수 능력</div>
        {stage.specialAbility ? (
          <div className="cr2-rival-tab-ability cr2-negative">
            {stage.specialAbility.description || getAbilityDesc(stage.specialAbility.type)}
          </div>
        ) : (
          <div className="cr2-gray" style={{ fontSize: 9 }}>없음</div>
        )}
      </div>

      <div className="cr2-rival-tab-section">
        <div className="cr2-rival-tab-section-title">시장 개입</div>
        {stage.marketIntervention ? (
          <div className="cr2-rival-tab-intervention cr2-negative">
            {stage.marketIntervention.description || getInterventionDesc(stage.marketIntervention.type)}
          </div>
        ) : (
          <div className="cr2-gray" style={{ fontSize: 9 }}>없음</div>
        )}
      </div>

      <div className="cr2-rival-tab-section">
        <div className="cr2-rival-tab-section-title cr2-gold">이번 구간 힌트</div>
        <div className="cr2-rival-tab-hint">{stage.hint}</div>
      </div>

      {(displayedRival?.netProfit || 0) < 0 && (displayedRival?.capital || 0) > 0 && (
        <div className="cr2-rival-tab-section">
          <div className="cr2-rival-tab-section-title">예상 파산</div>
          <div className="cr2-positive" style={{ fontSize: 10 }}>
            약 {Math.ceil(displayedRival.capital / Math.abs(displayedRival.netProfit))}턴 후
          </div>
        </div>
      )}
    </div>
  )
}

function getRivalProfileImage(rivalId) {
  return RIVALS.find(rival => rival.id === rivalId)?.profileImage || '/assets/logo_image-f7z3e97D.png'
}

function getTierColor(tier) {
  const map = {
    ENTRY: 'var(--cr2-gray)',
    MID: '#88FF88',
    SENIOR: 'var(--cr2-gold)',
    CHAMPION: 'var(--cr2-red)',
    BOSS: '#FF00FF',
  }
  return map[tier] || 'var(--cr2-gray)'
}

function getAbilityDesc(type) {
  const map = {
    MARKETING_BLITZ: '매 3턴 마케팅 집중 (인지도 +20%)',
    PRICE_DUMP: '매 5턴 가격 덤핑 (판매가 -30%)',
    COST_REDUCTION_STACK: '매 턴 원가 -0.5% 누적',
    QUALITY_RUSH: '매 3턴 품질 +5',
    BRAND_INVEST: '매 턴 브랜드 +0.2',
    PHASE_OPTIMIZER: '경기 국면 최적 전략 자동 적용',
    EVENT_AMPLIFY: '매 턴 외부 이벤트 강도 x1.5',
    AI_COUNTER: '플레이어 전략 패턴 분석 후 카운터',
  }
  return map[type] || type
}

function getInterventionDesc(type) {
  const map = {
    DEMAND_SUPPRESS: '매 5턴 전체 수요 -10%',
    SUPPLY_GLUT: '매 5턴 공급 과잉 압박',
    RAW_MATERIAL_MONOPOLY: '매 5턴 원자재 매점, 원가 +10%',
    ECONOMY_SUPPRESS: '매 3턴 경기 국면 강제 하향',
    CONSUMER_MANIPULATION: '매 3턴 브랜드 중시 소비자 +20%',
    PHASE_CHAOS: '매 3턴 경기 국면 무작위 변동',
    FORCE_EXTERNAL_EVENT: '매 턴 외부 이벤트 강제 발동',
    FULL_CONTROL: '매 턴 최악 경기 조건 강제',
  }
  return map[type] || type
}
