import { useGameStore } from '../store/useGameStore'
import { NextTab } from './rightPanel/NextTab'
import { OperationTab } from './rightPanel/OperationTab'
import { RivalTab } from './rightPanel/RivalTab'
import { SaleTab } from './rightPanel/SaleTab'

export default function RightPanel({ activeTab, onSettle }) {
  const gameState = useGameStore(state => state)
  const setCurrentStrategy = useGameStore(state => state.setCurrentStrategy)
  const setFactoryAction = useGameStore(state => state.setFactoryAction)

  return (
    <div className="cr2-right-panel">
      {activeTab === 'rival' && (
        <RivalTab gameState={gameState} />
      )}
      {activeTab === 'sale' && (
        <SaleTab
          gameState={gameState}
          setCurrentStrategy={setCurrentStrategy}
        />
      )}
      {activeTab === 'operation' && (
        <OperationTab
          gameState={gameState}
          setCurrentStrategy={setCurrentStrategy}
          setFactoryAction={setFactoryAction}
        />
      )}
      {activeTab === 'next' && (
        <NextTab
          gameState={gameState}
          onSettle={onSettle}
        />
      )}
    </div>
  )
}
