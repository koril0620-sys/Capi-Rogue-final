import { useEffect, useRef, useState } from 'react'

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

// 숫자를 0에서 목표값까지 굴려서 보여준다.
export default function CountUp({ value, duration = 900, format = v => v.toLocaleString(), className }) {
  const [display, setDisplay] = useState(() => (prefersReducedMotion() ? value : 0))
  const frameRef = useRef(null)

  useEffect(() => {
    if (prefersReducedMotion()) {
      frameRef.current = requestAnimationFrame(() => setDisplay(value))
      return () => cancelAnimationFrame(frameRef.current)
    }

    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      setDisplay(value * eased)
      if (progress < 1) frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameRef.current)
  }, [value, duration])

  return <span className={className}>{format(display)}</span>
}
