import { lazy, Suspense, useEffect } from 'react'
import { useGameStore } from './store/useGameStore'
import { loadSettings } from './logic/settingsEngine'
import { tryAutoLogin } from './logic/authEngine'
import { applyAudioSettings } from './logic/audioEngine'

import LoginScreen from './screens/LoginScreen'
import TitleScreen from './screens/TitleScreen'
const CharacterCreateScreen = lazy(() => import('./screens/CharacterCreateScreen'))
const AdvisorSelectScreen = lazy(() => import('./screens/AdvisorSelectScreen'))
const SlotSelectScreen = lazy(() => import('./screens/SlotSelectScreen'))
const MainScreen = lazy(() => import('./screens/MainScreen'))
const TutorialSlideScreen = lazy(() => import('./screens/TutorialSlideScreen'))
const EventScreen = lazy(() => import('./screens/EventScreen'))
const ResultScreen = lazy(() => import('./screens/ResultScreen'))
const RewardScreen = lazy(() => import('./screens/RewardScreen'))
const GameOverScreen = lazy(() => import('./screens/GameOverScreen'))
const EndingScreen = lazy(() => import('./screens/EndingScreen'))
const BossScreen = lazy(() => import('./screens/BossScreen'))
const AchievementScreen = lazy(() => import('./screens/AchievementScreen'))
const EconomyDictionary = lazy(() => import('./screens/EconomyDictionary'))
const MetaShopScreen = lazy(() => import('./screens/MetaShopScreen'))
const LeaderboardScreen = lazy(() => import('./screens/LeaderboardScreen'))
import PauseMenu from './components/menus/PauseMenu'
const GameSettings = lazy(() => import('./components/menus/GameSettings'))
const PlayRecord = lazy(() => import('./components/menus/PlayRecord'))
const AdvisorInfo = lazy(() => import('./components/menus/AdvisorInfo'))
const RivalDex = lazy(() => import('./components/menus/RivalDex'))

import './styles/global.css'
import './styles/login.css'
import './styles/title.css'
import './styles/character.css'
import './styles/advisor.css'
import './styles/main.css'
import './styles/panel.css'
import './styles/result.css'
import './styles/event.css'
import './styles/gameOver.css'
import './styles/ending.css'
import './styles/boss.css'
import './styles/achievement.css'
import './styles/achievementToast.css'
import './styles/reward.css'
import './styles/pause.css'
import './styles/settings.css'
import './styles/playRecord.css'
import './styles/rivalDex.css'
import './styles/advisorInfo.css'
import './styles/factory.css'
import './styles/loan.css'

export default function App() {
  const currentScreen = useGameStore(s => s.currentScreen)
  const isPaused = useGameStore(s => s.isPaused)
  const setCurrentScreen = useGameStore(s => s.setCurrentScreen)
  const setSettings = useGameStore(s => s.setSettings)

  useEffect(() => {
    const settings = loadSettings()
    setSettings(settings)
    applyAudioSettings(settings)

    tryAutoLogin().then(success => {
      setCurrentScreen(success ? 'title' : 'login')
    })
  }, [setCurrentScreen, setSettings])

  const screens = {
    login: <LoginScreen />,
    title: <TitleScreen />,
    characterCreate: <CharacterCreateScreen />,
    advisorSelect: <AdvisorSelectScreen />,
    slotSelect: <SlotSelectScreen />,
    tutorialSlide: <TutorialSlideScreen />,
    main: <MainScreen />,
    event: <EventScreen />,
    result: <ResultScreen />,
    reward: <RewardScreen />,
    gameOver: <GameOverScreen />,
    ending: <EndingScreen />,
    boss: <BossScreen />,
    achievement: <AchievementScreen />,
    dictionary: <EconomyDictionary />,
    settings: <GameSettings />,
    playRecord: <PlayRecord />,
    advisorInfo: <AdvisorInfo />,
    rivalDex: <RivalDex />,
    metaShop: <MetaShopScreen />,
    leaderboard: <LeaderboardScreen />,
  }

  return (
    <>
      <Suspense fallback={<div className="cr2-screen-loading">불러오는 중...</div>}>
        {screens[currentScreen] || <TitleScreen />}
      </Suspense>
      {isPaused && <PauseMenu />}
    </>
  )
}
