import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles/global.css'

const BASE_WIDTH = 1080
const BASE_HEIGHT = 720

function getViewportSize() {
  // 모바일 브라우저 주소창이 보였다 사라질 때도 실제 보이는 영역 기준으로 맞춘다.
  const vv = window.visualViewport
  return {
    width: vv?.width || window.innerWidth,
    height: vv?.height || window.innerHeight,
  }
}

function updateScale() {
  const root = document.getElementById('root')
  if (!root) return

  const { width, height } = getViewportSize()
  const scaleX = width / BASE_WIDTH
  const scaleY = height / BASE_HEIGHT
  const scale = Math.min(scaleX, scaleY)
  const offsetX = (width - BASE_WIDTH * scale) / 2
  const offsetY = (height - BASE_HEIGHT * scale) / 2

  root.style.width = BASE_WIDTH + 'px'
  root.style.height = BASE_HEIGHT + 'px'
  root.style.transform = `scale(${scale})`
  root.style.transformOrigin = 'top left'
  root.style.position = 'absolute'
  root.style.left = offsetX + 'px'
  root.style.top = offsetY + 'px'
}

window.addEventListener('resize', updateScale)
window.visualViewport?.addEventListener('resize', updateScale)
window.addEventListener('orientationchange', () => setTimeout(updateScale, 100))
updateScale()

// 모바일에서 화면을 누르면 전체 화면으로 (지원하는 브라우저만, 첫 터치 한 번)
const isTouch = window.matchMedia?.('(pointer: coarse)').matches
if (isTouch && document.documentElement.requestFullscreen) {
  window.addEventListener('touchend', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
      screen.orientation?.lock?.('landscape').catch(() => {})
    }
  }, { once: true })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
