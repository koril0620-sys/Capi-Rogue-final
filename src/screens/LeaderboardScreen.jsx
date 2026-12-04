import { useEffect, useState } from 'react'
import { useGameStore } from '../store/useGameStore'
import { loadLeaderboard } from '../logic/saveEngine'
import { ADVISORS } from '../constants/advisors'
import '../styles/meta.css'

function formatCapital(value) {
  if (value === null || value === undefined) return '-'
  const man = Math.floor(value / 10000)
  if (Math.abs(man) >= 10000) return `${(man / 10000).toFixed(1)}억원`
  return `${man.toLocaleString()}만원`
}

export default function LeaderboardScreen() {
  const setCurrentScreen = useGameStore(s => s.setCurrentScreen)
  const [rows, setRows] = useState(null)

  useEffect(() => {
    let ignore = false
    loadLeaderboard(20).then(data => {
      if (!ignore) setRows(data)
    })
    return () => {
      ignore = true
    }
  }, [])

  return (
    <div className="cr2-meta-screen cr2-scrollable">
      <div className="cr2-record-header">
        <button className="cr2-btn" onClick={() => setCurrentScreen('title')}>← 뒤로</button>
        <div className="cr2-record-title">랭킹 TOP 20</div>
      </div>

      {rows === null && <div className="cr2-loading">불러오는 중...</div>}
      {rows !== null && rows.length === 0 && (
        <div className="cr2-record-empty">
          아직 랭킹이 없습니다. 로그인한 뒤 플레이 기록을 저장하면 여기에 올라갑니다.
        </div>
      )}

      {rows !== null && rows.length > 0 && (
        <table className="cr2-leaderboard">
          <thead>
            <tr>
              <th>#</th>
              <th>CEO</th>
              <th>층수</th>
              <th>최종 자본</th>
              <th>결과</th>
              <th>어드바이저</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.username}-${index}`} className={index < 3 ? `cr2-rank-${index + 1}` : ''}>
                <td>{index + 1}</td>
                <td>{row.username}</td>
                <td>{row.clear_floor ?? '-'}</td>
                <td>{formatCapital(row.final_capital)}</td>
                <td>{row.result_type === 'CLEAR' ? `클리어 ${row.clear_grade || ''}` : '파산'}</td>
                <td>{ADVISORS.find(advisor => advisor.id === row.advisor_id)?.name || row.advisor_id || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
