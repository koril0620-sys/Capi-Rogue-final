import { getOperatingCost } from '../../logic/difficultyCurve'
import { RIVALS } from '../../constants/rivals'

export function getBackground(econPhase) {
  const bgMap = {
    boom: '/assets/bg_phase_boom-BqFLGgpW.jpg',
    growth: '/assets/bg_phase_growth-BN5UHyVn.jpg',
    stable: '/assets/bg_phase_stable-BS4q62fz.jpg',
    contraction: '/assets/bg_phase_contraction-CbRrs-qy.jpg',
    recession: '/assets/bg_phase_recession-CCyrxX4k.jpg',
  }
  return bgMap[econPhase] || bgMap.stable
}

export function phaseLabel(phase) {
  const map = {
    boom: '호황',
    growth: '성장',
    stable: '안정',
    contraction: '위축',
    recession: '불황',
  }
  return map[phase] || phase
}

export function getPhaseColor(phase) {
  const map = {
    boom: '#FFD700',
    growth: '#00FF41',
    stable: '#AAAAAA',
    contraction: '#FF8800',
    recession: '#DC143C',
  }
  return map[phase] || '#AAAAAA'
}

export function getPhaseDesc(phase) {
  const map = {
    boom: '소비 활발 · 품질 중시 소비자 ↑',
    growth: '경기 회복 · 균형 소비',
    stable: '일반적인 시장 상황',
    contraction: '소비 위축 · 가격 중시 소비자 ↑',
    recession: '극심한 침체 · 최저가 경쟁',
  }
  return map[phase] || ''
}

export function getDemandMultiplier(phase) {
  const map = { boom: 1.4, growth: 1.2, stable: 1.0, contraction: 0.8, recession: 0.6 }
  return map[phase] || 1.0
}

export function getMomentumLabel(momentum) {
  if (momentum >= 3) return '강한 상승'
  if (momentum >= 1) return '상승'
  if (momentum === 0) return '중립'
  if (momentum >= -2) return '약세'
  return '침체'
}

export function getRewardLabel(floor) {
  if (floor % 20 === 0) return '이번 층'
  const next = Math.ceil(floor / 20) * 20
  return `${next - floor}개월 후`
}

export function getStrategyWarning(gameState) {
  const price = gameState.currentStrategy?.price || 0
  const cost = gameState.cost || 3000
  const quality = gameState.quality || 0
  const debt = gameState.debt || 0
  const capital = gameState.capital || 0
  const loans = gameState.loans || []
  const orderAmount = gameState.currentStrategy?.orderAmount || 0
  const operatingCost = getOperatingCost(gameState.floor)
  const opexLabel = `${Math.round(operatingCost / 10000)}만원`
  const monthlyInterest = loans.reduce(
    (sum, loan) => sum + Math.floor(loan.principal * (loan.interestRate || 0.065) / 12),
    0,
  )
  const totalFixedCost = operatingCost + monthlyInterest
  const margin = price - cost
  const breakeven = margin > 0 ? Math.ceil(totalFixedCost / margin) : null

  if (capital <= 0) {
    return '⚠️ 자본이 바닥나 이번 달 생산을 못 합니다. 운영 탭에서 대출을 받아 버티세요.'
  }
  if (!price) return '가격을 설정하세요.'
  if (price < cost) return '⚠️ 판매가가 원가보다 낮습니다. 팔수록 손해입니다.'
  if (price < cost * 1.1) return `⚠️ 마진이 너무 낮습니다. 운영비(${opexLabel})를 감당하기 어렵습니다.`

  if (price > cost * 4 && quality < 10) return '⚠️ 고가 전략인데 품질이 너무 낮습니다. 소비자가 외면합니다.'
  if (price > cost * 3 && quality < 7) return '⚠️ 가격 대비 품질이 낮습니다. 점유율이 떨어질 수 있습니다.'
  if (price > cost * 2 && quality < 5) return '⚠️ 품질이 매우 낮습니다. 저가 전략을 고려하세요.'

  if (breakeven && orderAmount > 0 && orderAmount < breakeven) {
    return `⚠️ 발주량(${orderAmount.toLocaleString()})이 손익분기점(${breakeven.toLocaleString()})보다 낮습니다.`
  }
  if (monthlyInterest > operatingCost) return `⚠️ 월 이자(${(monthlyInterest / 10000).toFixed(0)}만원)가 운영비(${opexLabel})를 넘었습니다.`
  if (totalFixedCost > capital * 0.3) return `⚠️ 고정비용(${(totalFixedCost / 10000).toFixed(0)}만원)이 자본의 30%를 넘습니다.`

  if (debt > capital * 0.7) return '⚠️ 부채가 자본의 70%를 넘었습니다. 이자 부담이 큽니다.'
  if ((gameState.health || 0) <= 3) return '⚠️ 경영 체력이 위험 수준입니다. 흑자를 내야 합니다.'
  if ((gameState.momentum || 0) <= -3) return '⚠️ 연속 적자로 모멘텀이 매우 낮습니다.'
  if ((gameState.awareness || 0) < 5) return '⚠️ 인지도가 너무 낮습니다. 마케팅 투자가 필요합니다.'

  return '전략 안정권'
}

export function formatCapital(amount) {
  if (!amount) return '0원'
  const abs = Math.abs(amount)
  if (abs >= 100000000) return `${(amount / 100000000).toFixed(1)}억원`
  if (abs >= 10000) return `${Math.floor(amount / 10000)}만원`
  return `${amount.toLocaleString()}원`
}

export function calcMonthlyInterest(loans = []) {
  return loans.reduce((sum, loan) => (
    sum + Math.floor(loan.principal * (loan.interestRate / 12))
  ), 0)
}

export function getCreditGrade(score) {
  if (score >= 80) return 'A'
  if (score >= 60) return 'B'
  if (score >= 40) return 'C'
  return 'D'
}

export function getCreditColor(score) {
  if (score >= 80) return 'cr2-positive'
  if (score >= 60) return 'cr2-gold'
  if (score >= 40) return ''
  return 'cr2-negative'
}

export function getRivalProfileImage(rivalId) {
  return RIVALS.find(rival => rival.id === rivalId)?.profileImage || '/assets/logo_image-f7z3e97D.png'
}

export function getAdvisorProfileImage(id) {
  const map = {
    raider: '/assets/advisor_raider_profile-BG4Qmc-_.png',
    guardian: '/assets/advisor_guardian_profile-DheSXB--.png',
    analyst: '/assets/advisor_analyst_profile-aFBaficW.png',
    gambler: '/assets/advisor_gambler_profile-Mw_W8stF.png',
  }
  return map[id] || '/assets/logo_image-f7z3e97D.png'
}

export function getAdvisorShortName(id) {
  const map = {
    raider: 'Raider',
    guardian: 'Guardian',
    analyst: 'Analyst',
    gambler: 'Gambler',
  }
  return map[id] || ''
}
