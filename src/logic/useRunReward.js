import { useEffect, useState } from 'react'
import { useGameStore } from '../store/useGameStore'
import { awardRunPoints, loadMeta, saveMeta } from './metaEngine'

function computeReward(resultType, grade) {
  const state = useGameStore.getState()
  const meta = loadMeta(state.playerId)
  return awardRunPoints(meta, {
    floor: resultType === 'CLEAR' ? 120 : state.floor,
    resultType,
    grade,
    difficulty: state.difficulty,
    rivalsDefeated: state.stats?.rivalDominated || 0,
  })
}

// 판이 끝났을 때 한 번만 캐피 포인트를 지급한다.
// 지급 여부는 store의 runRewarded로 막아서 화면을 다시 열어도 중복되지 않는다.
export function useRunReward(resultType, grade = null) {
  const [earned] = useState(() => {
    const state = useGameStore.getState()
    if (state.runRewarded) return state.runRewardEarned || 0
    return computeReward(resultType, grade).earned
  })

  useEffect(() => {
    const state = useGameStore.getState()
    if (state.runRewarded) return
    const { earned: points, meta } = computeReward(resultType, grade)
    saveMeta(state.playerId, meta)
    useGameStore.setState({ runRewarded: true, runRewardEarned: points })
  }, [resultType, grade])

  return earned
}
