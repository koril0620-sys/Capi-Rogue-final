import { useState } from 'react'
import { useGameStore } from '../store/useGameStore'
import { playSFX } from '../logic/audioEngine'
import { DIFFICULTIES } from '../constants/difficulty'
import { todaySeed } from '../logic/rng'

const AVATARS = [
  {
    id: 'male_a',
    label: '남 A',
    src: '/assets/player_male_a_profile-_nb4zKZU.png',
    fullSrc: '/assets/player_male_a_full-DF6j0EBQ.png',
  },
  {
    id: 'male_b',
    label: '남 B',
    src: '/assets/player_male_b_profile-DqCZ6-iC.png',
    fullSrc: '/assets/player_male_b_full-BNlwZp8L.png',
  },
  {
    id: 'female_a',
    label: '여 A',
    src: '/assets/player_female_a_profile-VQBwtxfm.png',
    fullSrc: '/assets/player_female_a_full-CBD6AZpe.png',
  },
  {
    id: 'female_b',
    label: '여 B',
    src: '/assets/player_female_b_profile-Ca7EZ6ok.png',
    fullSrc: '/assets/player_female_b_full-D8QzBvRn.png',
  },
]

export default function CharacterCreateScreen() {
  const setCurrentScreen = useGameStore(s => s.setCurrentScreen)
  const setPlayerProfile = useGameStore(s => s.setPlayerProfile)
  const setRunOptions = useGameStore(s => s.setRunOptions)
  const runOptions = useGameStore(s => s.runOptions)

  const [avatar, setAvatar] = useState('male_a')
  const [ceoName, setCeoName] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [error, setError] = useState('')
  const [difficulty, setDifficulty] = useState(runOptions?.difficulty || 'normal')
  const [seedMode, setSeedMode] = useState('random')
  const [customSeed, setCustomSeed] = useState('')

  const handleStart = () => {
    if (!ceoName.trim()) {
      setError('CEO 이름을 입력하세요.')
      return
    }
    if (!companyName.trim()) {
      setError('회사 이름을 입력하세요.')
      return
    }

    playSFX('click')

    const selectedAvatar = AVATARS.find(a => a.id === avatar)
    const profile = {
      avatar: selectedAvatar?.src,
      avatarFull: selectedAvatar?.fullSrc,
      name: ceoName.trim(),
      company: companyName.trim(),
    }

    if (seedMode === 'custom' && !customSeed.trim()) {
      setError('시드를 입력하세요.')
      return
    }

    const seed = seedMode === 'daily'
      ? todaySeed()
      : seedMode === 'custom' ? customSeed.trim() : null

    setRunOptions({ difficulty, seed })
    setPlayerProfile(profile)
    setCurrentScreen('advisorSelect')
  }

  return (
    <div className="cr2-character-screen">
      <button
        className="cr2-btn cr2-back-btn"
        onClick={() => setCurrentScreen('title')}
      >
        이전으로
      </button>

      <div className="cr2-character-card">
        <div className="cr2-character-title">CEO를 설정하세요</div>

        <div className="cr2-avatar-section">
          <div className="cr2-avatar-label">프로필 사진 선택</div>
          <div className="cr2-avatar-grid">
            {AVATARS.map(av => (
              <div
                key={av.id}
                className={`cr2-avatar-item ${avatar === av.id ? 'cr2-selected' : ''}`}
                onClick={() => {
                  setAvatar(av.id)
                  playSFX('click')
                }}
              >
                <img src={av.src} alt={av.label} className="cr2-avatar-img" />
                <div className="cr2-avatar-name">{av.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="cr2-character-input-group">
          <div className="cr2-character-input-label">&gt; CEO 이름</div>
          <input
            className="cr2-character-input"
            type="text"
            value={ceoName}
            onChange={e => setCeoName(e.target.value)}
            placeholder="이름 입력"
            maxLength={12}
          />
        </div>

        <div className="cr2-character-input-group">
          <div className="cr2-character-input-label">&gt; 회사 이름</div>
          <input
            className="cr2-character-input"
            type="text"
            value={companyName}
            onChange={e => setCompanyName(e.target.value)}
            placeholder="회사명 입력"
            maxLength={16}
          />
        </div>

        <div className="cr2-character-input-group">
          <div className="cr2-character-input-label">&gt; 난이도</div>
          <div className="cr2-option-row">
            {Object.values(DIFFICULTIES).map(item => (
              <button
                key={item.id}
                type="button"
                className={`cr2-option-btn ${difficulty === item.id ? 'cr2-selected' : ''}`}
                onClick={() => {
                  playSFX('click')
                  setDifficulty(item.id)
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="cr2-option-desc">{DIFFICULTIES[difficulty].description}</div>
        </div>

        <div className="cr2-character-input-group">
          <div className="cr2-character-input-label">&gt; 시드</div>
          <div className="cr2-option-row">
            {[
              { id: 'random', label: '무작위' },
              { id: 'daily', label: '오늘의 챌린지' },
              { id: 'custom', label: '직접 입력' },
            ].map(item => (
              <button
                key={item.id}
                type="button"
                className={`cr2-option-btn ${seedMode === item.id ? 'cr2-selected' : ''}`}
                onClick={() => {
                  playSFX('click')
                  setSeedMode(item.id)
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          {seedMode === 'daily' && (
            <div className="cr2-option-desc">오늘은 모두 같은 경기 흐름과 이벤트를 만납니다. ({todaySeed()})</div>
          )}
          {seedMode === 'custom' && (
            <input
              className="cr2-character-input"
              type="text"
              value={customSeed}
              onChange={e => setCustomSeed(e.target.value)}
              placeholder="친구와 같은 시드를 입력하면 같은 판을 겨룰 수 있어요"
              maxLength={24}
            />
          )}
        </div>

        {error && <div className="cr2-character-error">{error}</div>}

        <button
          className="cr2-btn cr2-character-start-btn"
          onClick={handleStart}
        >
          시작하기
        </button>
      </div>
    </div>
  )
}
