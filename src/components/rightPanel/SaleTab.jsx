import { useState } from 'react'
import { getMaxOrderAmount } from '../../logic/settlementEngine'
import { getOperatingCost } from '../../logic/difficultyCurve'
import { getCurrentStage } from '../../constants/monopol'
import { RIVALS } from '../../constants/rivals'
import { playSFX } from '../../logic/audioEngine'

export function SaleTab({ gameState, setCurrentStrategy }) {
  const currentStrategy = gameState.currentStrategy || {}
  const initialPriceKey = currentStrategy.priceKey || currentStrategy.priceMultiplier || null
  const initialQuality = currentStrategy.qualityMode || currentStrategy.qualityAction || 'maintain'
  const currentQuality = gameState.quality || 8
  const [selectedPrice, setSelectedPrice] = useState(initialPriceKey)
  const [selectedOrder, setSelectedOrder] = useState(currentStrategy.orderAmount || 0)
  const [selectedOrderKey, setSelectedOrderKey] = useState(currentStrategy.orderKey || null)
  const [selectedQuality, setSelectedQuality] = useState(initialQuality)
  const [customPrice, setCustomPrice] = useState(
    (!initialPriceKey || initialPriceKey === 'custom') && currentStrategy.price
      ? String(currentStrategy.price)
      : '',
  )
  const [customOrder, setCustomOrder] = useState(
    currentStrategy.orderKey === 'custom' && currentStrategy.orderAmount
      ? String(currentStrategy.orderAmount)
      : '',
  )
  const [qualCustomVal, setQualCustomVal] = useState(
    initialQuality === 'custom' && currentStrategy.qualityMultiplier
      ? String(Math.floor(currentQuality * currentStrategy.qualityMultiplier))
      : '',
  )

  const [priceError, setPriceError] = useState('')
  const [orderError, setOrderError] = useState('')
  const [qualError, setQualError] = useState('')

  const cost = gameState.cost || 3000
  const getEffectiveCost = () => {
    const base = gameState.cost || 3000
    if (selectedQuality === 'reduce') return Math.floor(base * 0.8)
    if (selectedQuality === 'upgrade') return Math.floor(base * 1.25)
    if (selectedQuality === 'custom' && qualCustomVal) {
      const inputQual = parseInt(qualCustomVal, 10)
      if (!Number.isNaN(inputQual) && currentQuality > 0) {
        const multiplier = inputQual / currentQuality
        return Math.floor(base * multiplier)
      }
    }
    return base
  }
  const getEffectiveQuality = () => {
    const quality = gameState.quality || 8
    if (selectedQuality === 'reduce') return Math.floor(quality * 0.8)
    if (selectedQuality === 'upgrade') return Math.floor(quality * 1.2)
    if (selectedQuality === 'custom' && qualCustomVal) {
      const inputQual = parseInt(qualCustomVal, 10)
      if (!Number.isNaN(inputQual)) return inputQual
    }
    return quality
  }
  const effectiveCost = getEffectiveCost()
  const maxOrder = getMaxOrderAmount(gameState.capital, effectiveCost, gameState.orderCap)
  const rivalPrice = gameState.rivalPrice || null
  const stage = getCurrentStage(gameState.floor)
  const rivalInfos = (() => {
    if (Array.isArray(gameState.rivals) && gameState.rivals.length > 0) {
      return gameState.rivals.map((rival, index) => {
        const rivalRecord = typeof rival === 'string' ? { id: rival } : rival || {}
        const rivalId = rivalRecord.id || rivalRecord.rival || rivalRecord.rivalId
        const rivalData = RIVALS.find(entry => entry.id === rivalId)
        return {
          key: rivalId || `rival-${index}`,
          name: rivalRecord.rivalName || rivalRecord.name || rivalData?.name || `라이벌 ${index + 1}`,
          company: rivalRecord.company || rivalData?.company || '',
          price: rivalRecord.price || rivalRecord.rivalPrice || rivalPrice || 10000,
          quality: rivalRecord.quality ?? rivalRecord.stats?.quality ?? rivalData?.stats?.quality ?? '?',
          tier: rivalRecord.tier || rivalData?.tier || '',
        }
      })
    }
    if (!stage) return []
    const rivalData = RIVALS.find(rival => rival.id === stage.rival)
    return [{
      key: stage.rival,
      name: stage.rivalName,
      company: stage.company,
      price: rivalPrice || 10000,
      quality: gameState.rivalQuality || rivalData?.stats?.quality || '?',
      tier: stage.tier,
    }]
  })()

  const fixedCost = getOperatingCost(gameState.floor) + (gameState.loans || []).reduce(
    (sum, loan) => sum + Math.floor(loan.principal * (loan.interestRate || 0.065) / 12),
    0,
  )

  const getBreakeven = (price) => {
    const margin = price - effectiveCost
    return margin > 0 ? Math.ceil(fixedCost / margin) : null
  }

  const getRivalDiff = (price) => {
    if (!rivalPrice) return null
    return (((price - rivalPrice) / rivalPrice) * 100).toFixed(1)
  }

  const validatePrice = (raw) => {
    if (raw === '') return ''
    const val = parseInt(raw, 10)
    if (isNaN(val)) return '숫자만 입력하세요.'
    if (val <= 0) return '0원보다 커야 합니다.'
    if (val < effectiveCost) return `원가(${effectiveCost.toLocaleString()}원)보다 낮으면 적자입니다.`
    if (val > effectiveCost * 10) return `원가의 10배(${(effectiveCost * 10).toLocaleString()}원) 이하로 입력하세요.`
    return ''
  }

  const validateOrder = (raw) => {
    if (raw === '') return ''
    const val = parseInt(raw, 10)
    if (isNaN(val)) return '숫자만 입력하세요.'
    if (val <= 0) return '1개 이상 입력하세요.'
    if (val > maxOrder) return `최대 발주 가능 수량은 ${maxOrder.toLocaleString()}개입니다.`
    return ''
  }

  const validateQual = (raw, baseQuality) => {
    if (raw === '') return ''
    const val = parseInt(raw, 10)
    if (isNaN(val)) return '숫자만 입력하세요.'
    const minQual = Math.max(1, Math.floor(baseQuality * 0.5))
    const maxQual = baseQuality
    if (val < minQual) return `최소 ${minQual} 이상 입력하세요.`
    if (val > maxQual) return `최대 ${maxQual} 이하 입력하세요.`
    return ''
  }

  const priceOpts = [
    { key: 'x13', label: '×1.3', price: Math.floor(effectiveCost * 1.3) },
    { key: 'x2',  label: '×2',   price: Math.floor(effectiveCost * 2)   },
    { key: 'x3',  label: '×3',   price: Math.floor(effectiveCost * 3)   },
    { key: 'x4',  label: '×4',   price: Math.floor(effectiveCost * 4)   },
  ]

  const lastShare = (gameState.playerShareHistory || []).slice(-1)[0] ?? 0.5
  const myDemand = Math.floor((gameState.lastTotalDemand || 1000) * lastShare)

  const orderOpts = [
    { key: 'con', label: '보수적', amount: Math.floor(myDemand * 0.7) },
    { key: 'std', label: '표준',   amount: myDemand                    },
    { key: 'agg', label: '공격적', amount: Math.floor(myDemand * 1.3) },
    { key: 'max', label: '자본MAX', amount: maxOrder                   },
  ]
  const isOrderOptionDisabled = amount => amount <= 0 || amount > maxOrder

  const qualOpts = [
    {
      key: 'reduce',
      label: '절감',
      cost: Math.floor(cost * 0.8),
      color: 'var(--cr2-lime)',
      qualityDisplay: `품질: ${Math.floor(currentQuality * 0.8)}`,
    },
    {
      key: 'maintain',
      label: '유지',
      cost,
      color: 'var(--cr2-white)',
      qualityDisplay: `품질: ${currentQuality}`,
    },
    {
      key: 'upgrade',
      label: '고급',
      cost: Math.floor(cost * 1.25),
      color: 'var(--cr2-red)',
      qualityDisplay: `품질: ${Math.floor(currentQuality * 1.2)}`,
    },
  ]

  const handlePrice = (price, key) => {
    setSelectedPrice(key)
    setCustomPrice('')
    setPriceError('')
    setCurrentStrategy({ price, priceKey: key, priceMultiplier: key })
    playSFX('click')
  }

  const handleOrder = (amount, key) => {
    if (isOrderOptionDisabled(amount)) return
    setSelectedOrder(amount)
    setSelectedOrderKey(key)
    setCustomOrder('')
    setOrderError('')
    setCurrentStrategy({ orderAmount: amount, orderKey: key })
    playSFX('click')
  }

  const handleQuality = (key) => {
    setSelectedQuality(key)
    setQualCustomVal('')
    setQualError('')
    setCurrentStrategy({ qualityMode: key, qualityAction: key })
    playSFX('click')
  }

  const currentPrice = selectedPrice
    ? priceOpts.find(option => option.key === selectedPrice)?.price
      || parseInt(customPrice, 10)
    : null

  return (
    <div style={{
      padding: '10px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      height: '100%',
      overflowY: 'auto',
    }}>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        fontSize: '9px',
        padding: '6px 8px',
        background: 'rgba(0,0,0,0.5)',
        border: '1px solid rgba(0,170,0,0.3)',
        marginBottom: '6px',
      }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          <span style={{ color: 'var(--cr2-gray)' }}>원가</span>
          <span style={{ color: 'var(--cr2-white)' }}>
            {effectiveCost.toLocaleString()}원
          </span>
          <span style={{ color: 'var(--cr2-gray)', fontSize: '8px' }}>
            (품질 {getEffectiveQuality()} 기준)
          </span>
        </div>

        {rivalInfos.length > 0 && (
          <div style={{
            borderTop: '1px solid rgba(220,20,60,0.3)',
            paddingTop: '4px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}>
            {rivalInfos.map(rival => (
              <div key={rival.key} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ color: 'var(--cr2-red)', fontSize: '9px' }}>
                  {rival.name} {rival.company && `(${rival.company})`}
                </div>
                <div style={{ display: 'flex', gap: '10px', fontSize: '8px', flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--cr2-gray)' }}>
                    가격 <span style={{ color: 'var(--cr2-red)' }}>
                      {rival.price.toLocaleString()}원
                    </span>
                  </span>
                  <span style={{ color: 'var(--cr2-gray)' }}>
                    품질 <span style={{ color: 'var(--cr2-red)' }}>
                      {rival.quality}
                    </span>
                  </span>
                  {rival.tier && (
                    <span style={{ color: 'var(--cr2-gray)' }}>
                      [{rival.tier}]
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ order: 2 }}>
        <div style={{ fontSize: '9px', color: 'var(--cr2-lime)', marginBottom: '5px' }}>
          가격 선택
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '4px',
          marginBottom: '4px',
        }}>
          {priceOpts.map(opt => (
            <button
              key={opt.key}
              onClick={() => handlePrice(opt.price, opt.key)}
              style={{
                background: selectedPrice === opt.key
                  ? 'rgba(0,255,65,0.15)' : 'var(--cr2-bg2)',
                border: `1px solid ${selectedPrice === opt.key
                  ? 'var(--cr2-lime)' : 'var(--cr2-green)'}`,
                color: 'var(--cr2-white)',
                fontFamily: "'Press Start 2P', 'Noto Sans KR', monospace",
                padding: '8px 4px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '3px',
                boxShadow: selectedPrice === opt.key
                  ? '0 0 6px rgba(0,255,65,0.25)' : 'none',
              }}
            >
              <span style={{ fontSize: '11px', color: 'var(--cr2-lime)' }}>
                {opt.label}
              </span>
              <span style={{ fontSize: '8px', color: 'var(--cr2-gray)' }}>
                {opt.price.toLocaleString()}원
              </span>
            </button>
          ))}
        </div>

        <div style={{ marginTop: '4px' }}>
          <input
            type="number"
            value={customPrice}
            placeholder="판매가 직접 입력 (원)"
            onChange={event => {
              const raw = event.target.value
              setCustomPrice(raw)
              const err = validatePrice(raw)
              setPriceError(err)
              if (!err && raw !== '') {
                setSelectedPrice('custom')
                setCurrentStrategy({
                  price: parseInt(raw, 10),
                  priceKey: 'custom',
                  priceMultiplier: 'custom',
                })
                playSFX('click')
              }
            }}
            style={{
              width: '100%',
              background: selectedPrice === 'custom'
                ? 'rgba(0,255,65,0.08)'
                : priceError ? 'rgba(220,20,60,0.08)'
                  : 'rgba(0,0,0,0.5)',
              border: `1px solid ${
                priceError ? 'var(--cr2-red)'
                  : selectedPrice === 'custom' ? 'var(--cr2-lime)'
                    : 'rgba(0,170,0,0.4)'
              }`,
              color: 'var(--cr2-white)',
              padding: '6px 10px',
              fontFamily: "'Press Start 2P', 'Noto Sans KR', monospace",
              fontSize: '9px',
              boxSizing: 'border-box',
            }}
          />
          {priceError && (
            <div style={{
              fontSize: '8px',
              color: 'var(--cr2-red)',
              marginTop: '3px',
              fontFamily: "'Noto Sans KR', sans-serif",
            }}>
              ⚠️ {priceError}
            </div>
          )}
          {!priceError && selectedPrice === 'custom' && customPrice && (
            <div style={{
              fontSize: '8px',
              color: 'var(--cr2-gold)',
              marginTop: '3px',
            }}>
              손익분기: {getBreakeven(parseInt(customPrice, 10))?.toLocaleString()}개
              {rivalPrice && ` · 라이벌 대비 ${getRivalDiff(parseInt(customPrice, 10))}%`}
            </div>
          )}
        </div>

        {selectedPrice !== 'custom' && currentPrice && currentPrice > effectiveCost && (
          <div style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            fontSize: '9px',
            padding: '4px 6px',
            background: 'rgba(0,0,0,0.4)',
            borderLeft: '2px solid var(--cr2-lime)',
            marginTop: '4px',
          }}>
            {rivalPrice && (
              <span style={{
                color: parseFloat(getRivalDiff(currentPrice)) < 0
                  ? 'var(--cr2-lime)' : 'var(--cr2-red)',
              }}>
                라이벌 대비 {getRivalDiff(currentPrice)}%
              </span>
            )}
            <span style={{ color: 'var(--cr2-gold)' }}>
              손익분기 {getBreakeven(currentPrice)?.toLocaleString()}개
            </span>
          </div>
        )}
      </div>

      <div style={{ order: 3 }}>
        <div style={{
          fontSize: '9px',
          color: 'var(--cr2-lime)',
          marginBottom: '5px',
          display: 'flex',
          gap: '6px',
          flexWrap: 'wrap',
        }}>
          <span>발주량</span>
          <span style={{ color: 'var(--cr2-gray)' }}>
            최대 {maxOrder.toLocaleString()}개 (자본 기준)
          </span>
          {gameState.selectedAdvisor === 'guardian' && (
            <span style={{ color: 'var(--cr2-gray)' }}>Guardian: 실제 생산 -5%</span>
          )}
          {myDemand > 0 && (
            <span style={{ color: 'var(--cr2-gold)' }}>
              예상 수요 {myDemand.toLocaleString()}개
            </span>
          )}
        </div>

        {selectedOrder > 0 && (
          <div style={{
            fontSize: '10px',
            color: 'var(--cr2-lime)',
            marginBottom: '6px',
            letterSpacing: '0.5px',
          }}>
            생산비용: {selectedOrder.toLocaleString()}개 × {gameState.cost.toLocaleString()}원
            {' = '}
            <span style={{ color: 'var(--cr2-white)', fontWeight: 'bold' }}>
              {(selectedOrder * gameState.cost).toLocaleString()}원
            </span>
          </div>
        )}

        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '4px',
          marginBottom: '4px',
        }}>
          {orderOpts.map(opt => {
            const disabled = isOrderOptionDisabled(opt.amount)
            return (
            <button
              key={opt.key}
              disabled={disabled}
              onClick={() => handleOrder(opt.amount, opt.key)}
              style={{
                background: selectedOrderKey === opt.key
                  ? 'rgba(0,255,65,0.15)' : 'var(--cr2-bg2)',
                border: `1px solid ${selectedOrderKey === opt.key
                  ? 'var(--cr2-lime)' : 'var(--cr2-green)'}`,
                color: 'var(--cr2-white)',
                fontFamily: "'Press Start 2P', 'Noto Sans KR', monospace",
                padding: '8px 4px',
                opacity: disabled ? 0.3 : 1,
                cursor: disabled ? 'not-allowed' : 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '3px',
                boxShadow: selectedOrderKey === opt.key
                  ? '0 0 6px rgba(0,255,65,0.25)' : 'none',
              }}
            >
              <span style={{ fontSize: '10px', color: 'var(--cr2-lime)' }}>
                {opt.label}
              </span>
              <span style={{ fontSize: '8px', color: 'var(--cr2-gray)' }}>
                {opt.amount.toLocaleString()}개
              </span>
            </button>
            )
          })}
        </div>

        <div style={{ marginTop: '4px' }}>
          <input
            type="number"
            value={customOrder}
            placeholder={`직접 입력 (최대 ${maxOrder.toLocaleString()})`}
            onChange={event => {
              const raw = event.target.value
              setCustomOrder(raw)
              const err = validateOrder(raw)
              setOrderError(err)
              if (!err && raw !== '') {
                const num = parseInt(raw, 10)
                if (!isNaN(num) && num > 0) {
                  if (num > maxOrder) {
                    setCustomOrder(String(maxOrder))
                    setSelectedOrder(maxOrder)
                    setSelectedOrderKey('custom')
                    setCurrentStrategy({ orderAmount: maxOrder, orderKey: 'custom' })
                    return
                  }
                  setSelectedOrder(num)
                  setSelectedOrderKey('custom')
                  setCurrentStrategy({ orderAmount: num, orderKey: 'custom' })
                }
                playSFX('click')
              }
            }}
            style={{
              width: '100%',
              background: selectedOrderKey === 'custom'
                ? 'rgba(0,255,65,0.08)'
                : orderError ? 'rgba(220,20,60,0.08)'
                  : 'rgba(0,0,0,0.5)',
              border: `1px solid ${
                orderError ? 'var(--cr2-red)'
                  : selectedOrderKey === 'custom' ? 'var(--cr2-lime)'
                    : 'rgba(0,170,0,0.4)'
              }`,
              color: 'var(--cr2-white)',
              padding: '6px 10px',
              fontFamily: "'Press Start 2P', 'Noto Sans KR', monospace",
              fontSize: '9px',
              boxSizing: 'border-box',
            }}
          />
          {orderError && (
            <div style={{
              fontSize: '8px',
              color: 'var(--cr2-red)',
              marginTop: '3px',
              fontFamily: "'Noto Sans KR', sans-serif",
            }}>
              ⚠️ {orderError}
            </div>
          )}
          {!orderError && selectedOrderKey === 'custom' && customOrder && (
            <div style={{
              fontSize: '8px',
              color: 'var(--cr2-gold)',
              marginTop: '3px',
            }}>
              생산비: {(parseInt(customOrder, 10) * effectiveCost * (1 - (gameState.costReductionTotal || 0)) / 10000).toFixed(0)}만원
            </div>
          )}
        </div>
      </div>

      <div style={{ order: 1 }}>
        <div style={{
          fontSize: '9px',
          color: 'var(--cr2-lime)',
          marginBottom: '5px',
          display: 'flex',
          gap: '6px',
        }}>
          <span>품질 수준</span>
          <span style={{ color: 'var(--cr2-gray)' }}>현재 {gameState.quality}</span>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: '4px',
        }}>
          {qualOpts.map(opt => (
            <button
              key={opt.key}
              onClick={() => handleQuality(opt.key)}
              style={{
                background: selectedQuality === opt.key
                  ? 'rgba(0,255,65,0.15)' : '#0A0A0F',
                border: `2px solid ${selectedQuality === opt.key
                  ? opt.color : 'var(--cr2-green)'}`,
                color: 'var(--cr2-white)',
                fontFamily: "'Press Start 2P', 'Noto Sans KR', monospace",
                padding: '8px 4px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '3px',
              }}
            >
              <span style={{ fontSize: '10px', color: opt.color }}>
                {opt.label}
              </span>
              <span style={{ fontSize: '7px', color: 'var(--cr2-gray)' }}>
                {opt.cost.toLocaleString()}원
              </span>
              <span style={{
                fontSize: '7px',
                color: opt.key === 'reduce' ? 'var(--cr2-lime)'
                  : opt.key === 'upgrade' ? 'var(--cr2-red)'
                    : 'var(--cr2-gray)',
                marginTop: '1px',
              }}>
                ({opt.qualityDisplay})
              </span>
            </button>
          ))}
        </div>

        <div style={{ marginTop: '4px' }}>
          <input
            type="number"
            value={qualCustomVal}
            placeholder={`품질 입력 (${Math.max(1, Math.floor(currentQuality * 0.5))} ~ ${currentQuality})`}
            step="1"
            min={Math.max(1, Math.floor(currentQuality * 0.5))}
            max={currentQuality}
            onChange={event => {
              const raw = event.target.value
              setQualCustomVal(raw)
              const err = validateQual(raw, currentQuality)
              setQualError(err)
              if (!err && raw !== '') {
                const inputQual = parseInt(raw, 10)
                const multiplier = inputQual / currentQuality
                setSelectedQuality('custom')
                setCurrentStrategy({
                  qualityMode: 'custom',
                  qualityAction: 'custom',
                  qualityMultiplier: multiplier,
                })
                playSFX('click')
              }
            }}
            style={{
              width: '100%',
              background: selectedQuality === 'custom'
                ? 'rgba(0,255,65,0.08)'
                : qualError
                  ? 'rgba(220,20,60,0.08)'
                  : 'rgba(0,0,0,0.5)',
              border: `1px solid ${
                qualError
                  ? 'var(--cr2-red)'
                  : selectedQuality === 'custom'
                    ? 'var(--cr2-lime)'
                    : 'rgba(0,170,0,0.4)'
              }`,
              color: 'var(--cr2-white)',
              padding: '6px 10px',
              fontFamily: "'Press Start 2P', 'Noto Sans KR', monospace",
              fontSize: '9px',
              boxSizing: 'border-box',
            }}
          />

          {qualError && (
            <div style={{
              fontSize: '8px',
              color: 'var(--cr2-red)',
              marginTop: '3px',
              fontFamily: "'Noto Sans KR', sans-serif",
            }}>
              ⚠️ {qualError}
            </div>
          )}

          {!qualError && selectedQuality === 'custom' && qualCustomVal && (
            <div style={{
              fontSize: '9px',
              color: 'var(--cr2-gray)',
              marginTop: '3px',
            }}>
              설정 품질: {parseInt(qualCustomVal, 10)}
              &nbsp;·&nbsp;
              예상 원가: {Math.floor(cost * (parseInt(qualCustomVal, 10) / currentQuality)).toLocaleString()}원
            </div>
          )}
        </div>
      </div>

    </div>
  )
}
