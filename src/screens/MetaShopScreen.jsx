import { useState } from 'react'
import { useGameStore } from '../store/useGameStore'
import { META_PERKS } from '../constants/metaPerks'
import { buyPerk, getNextPerkCost, getPerkLevel, loadMeta, saveMeta } from '../logic/metaEngine'
import { playSFX } from '../logic/audioEngine'
import '../styles/meta.css'

export default function MetaShopScreen() {
  const playerId = useGameStore(s => s.playerId)
  const setCurrentScreen = useGameStore(s => s.setCurrentScreen)
  const [meta, setMeta] = useState(() => loadMeta(playerId))

  const handleBuy = (perkId) => {
    const next = buyPerk(meta, perkId)
    if (!next) {
      playSFX('loss')
      return
    }
    playSFX('profit')
    saveMeta(playerId, next)
    setMeta(next)
  }

  return (
    <div className="cr2-meta-screen cr2-scrollable">
      <div className="cr2-record-header">
        <button className="cr2-btn" onClick={() => setCurrentScreen('title')}>← 뒤로</button>
        <div className="cr2-record-title">성장 (영구 강화)</div>
      </div>

      <div className="cr2-meta-summary">
        <div className="cr2-meta-points">{meta.points} CP</div>
        <div className="cr2-meta-sub">
          캐피 포인트는 판이 끝날 때마다 도달 층수, 쓰러뜨린 라이벌, 클리어 등급에 따라 쌓입니다.
        </div>
        <div className="cr2-meta-sub">
          누적 {meta.totalEarned} CP · 플레이 {meta.runs}회 · 최고 {meta.bestFloor}층
        </div>
      </div>

      <div className="cr2-meta-grid">
        {META_PERKS.map(perk => {
          const level = getPerkLevel(meta, perk.id)
          const cost = getNextPerkCost(meta, perk.id)
          const maxed = cost === null
          const affordable = !maxed && meta.points >= cost

          return (
            <div key={perk.id} className={`cr2-meta-card ${maxed ? 'cr2-meta-maxed' : ''}`}>
              <div className="cr2-meta-card-name">{perk.name}</div>
              <div className="cr2-meta-card-desc">{perk.description}</div>
              <div className="cr2-meta-level">
                {Array.from({ length: perk.maxLevel }, (_, index) => (
                  <span key={index} className={index < level ? 'cr2-meta-pip-on' : 'cr2-meta-pip'}>■</span>
                ))}
              </div>
              <button
                className="cr2-btn cr2-meta-buy"
                disabled={!affordable}
                onClick={() => handleBuy(perk.id)}
              >
                {maxed ? '최대' : `${cost} CP`}
              </button>
            </div>
          )
        })}
      </div>

      <div className="cr2-meta-sub cr2-meta-footnote">
        강화는 다음 새 게임부터 적용됩니다.{!playerId && ' 게스트 강화는 이 브라우저에만 저장됩니다.'}
      </div>
    </div>
  )
}
