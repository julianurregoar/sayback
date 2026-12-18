'use client'
import { useEffect, useRef } from 'react'

// A moving stack of translucent contour lines. Low frequencies bend the rim.
export function Orb({
  level,
  children,
}: {
  level?: React.RefObject<number>
  children: React.ReactNode
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0,
      last = 0
    const draw = (ms: number) => {
      if (!reduced) frame = requestAnimationFrame(draw)
      if (ms - last < 40 && last) return
      last = ms
      const t = ms / 1600,
        power = Math.min(1, level?.current || 0)
      ctx.clearRect(0, 0, 720, 720)
      for (let i = 0; i < 128; i++) {
        const f = i / 128
        ctx.beginPath()
        for (let k = 0; k <= 150; k++) {
          const a = (k * Math.PI) / 75
          const r =
            262 +
            28 * Math.cos(a * 3 + f * 4 + t) +
            17 * Math.sin(a * 4 + t * 2 - f * 5) +
            power * 24 * Math.sin(5 * a + t * 4)
          const x = 360 + r * Math.cos(a) * (0.84 + 0.15 * Math.sin(f * 5 + t))
          const y =
            360 +
            r * Math.sin(a) * (0.8 + 0.18 * Math.cos(f * 6 + t)) +
            35 * Math.sin(f * 6 + a * 2 + t)
          ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.strokeStyle = 'hsla(' + (216 + f * 66) + ',95%,65%,0.46)'
        ctx.lineWidth = 1.35
        ctx.stroke()
      }
    }
    draw(0)
    return () => cancelAnimationFrame(frame)
  }, [level])
  return (
    <div className="orb" aria-hidden>
      <canvas ref={canvas} width="720" height="720" />
      {children}
    </div>
  )
}
