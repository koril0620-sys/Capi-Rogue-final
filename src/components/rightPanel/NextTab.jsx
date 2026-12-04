import { getCurrentStage } from '../../constants/monopol'
import { getOperatingCost } from '../../logic/difficultyCurve'
import { CapitalLineChart, RevenueBarChart, ShareDonutChart } from './charts'

export function NextTab({ gameState, onSettle }) {
  const stage = getCurrentStage(gameState.floor)
  const strategy = gameState.currentStrategy || {}
  const cost = gameState.cost || 3000
  const price = strategy.price || cost * 2
  const orderAmount = strategy.orderAmount || 0
  const marketingBudget = strategy.marketingBudget || 0
  const loans = gameState.loans || []

  const productionCost = orderAmount * cost * (1 - (gameState.costReductionTotal || 0))
  const operatingCost = getOperatingCost(gameState.floor)
  const interest = loans.reduce((sum, loan) => sum + Math.floor((loan.principal * loan.interestRate) / 12), 0)
  const totalExpense = productionCost + marketingBudget + operatingCost + interest

  const margin = price - cost
  const breakeven = margin > 0 ? Math.ceil((operatingCost + interest) / margin) : null
  const expectedRevenue = orderAmount * price * 0.7
  const expectedProfit = expectedRevenue - totalExpense
  const currentShare = (gameState.playerShareHistory || []).slice(-1)[0] || 0

  return (
    <div className="cr2-panel-content cr2-next-tab">
      <div className="cr2-next-charts">
        <ShareDonutChart
          share={currentShare}
          rivalName={stage?.rivalName}
        />

        <RevenueBarChart
          revenueHistory={gameState.revenueHistory}
          profitHistory={gameState.profitHistory}
        />

        <CapitalLineChart
          capitalHistory={gameState.capitalHistory}
        />
      </div>

      <div className="cr2-next-divider" />

      <div className="cr2-next-summary">
        <div className="cr2-next-summary-title">이번 달 예상</div>
        <div className="cr2-next-row">
          <span>가격</span>
          <span>{price.toLocaleString()}원</span>
        </div>
        <div className="cr2-next-row">
          <span>발주</span>
          <span>{orderAmount.toLocaleString()}개</span>
        </div>
        <div className="cr2-next-row cr2-negative">
          <span>예정 지출</span>
          <span>{(totalExpense / 10000).toFixed(0)}만원</span>
        </div>
        {breakeven && (
          <div className="cr2-next-row cr2-gold">
            <span>손익분기점</span>
            <span>{breakeven.toLocaleString()}개</span>
          </div>
        )}
        <div className={`cr2-next-row cr2-next-profit ${expectedProfit >= 0 ? 'cr2-positive' : 'cr2-negative'}`}>
          <span>예상 순이익</span>
          <span>{expectedProfit >= 0 ? '+' : ''}{(expectedProfit / 10000).toFixed(0)}만원</span>
        </div>
      </div>

      <div className="cr2-next-desc cr2-gray">
        점유율과 손익은 정산에서 확정됩니다.
      </div>

      <button className="cr2-btn cr2-settle-btn" onClick={onSettle}>
        정산하기
      </button>
    </div>
  )
}
