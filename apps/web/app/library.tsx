import { CoachSelector } from './coach-selector'
import type { Coach } from './landing'
import { useLanguage } from './language'
import { FirstSteps } from './warmup'
import { useState, useEffect } from 'react'
import { request } from './client'
import { Mic, ArrowUpRight, ArrowRight } from 'lucide-react'
const scenes = [
  [
    'Coffee run',
    'Order your usual and ask for a change.',
    'Café • Beginner',
    '#f7deca',
    'M27 45Q52 51 82 42L78 70Q56 93 33 74ZM82 50Q104 43 91 62L79 67M18 80Q50 95 94 77M42 35C51 28 34 24 48 15M58 33C73 23 52 18 64 8M37 51L42 71M43 53L48 76',
  ],
  [
    'Apartment viewing',
    'Ask a landlord what the rent includes.',
    'Housing • Beginner',
    '#dde9d9',
    'M16 83L21 35L52 14L87 33L88 83ZM10 42L52 9L96 34M32 82V55L48 54L49 82M59 49V32L75 33L76 49ZM67 33V48M59 41H75M60 60L77 59L77 74H60ZM70 60V73M9 84H98',
  ],
  [
    'First interview',
    'Tell a hiring manager about yourself.',
    'Work • Intermediate',
    '#e3def7',
    'M26 84L32 56L72 54L83 85M17 46L86 43L85 52L16 54ZM34 41L30 19L70 16L75 44M43 30Q48 24 54 30Q49 39 43 30M37 60L34 76M78 41L77 27H90L89 42M91 31Q102 33 90 38',
  ],
  [
    'Meet a neighbour',
    'Introduce yourself and make small talk.',
    'Social • Beginner',
    '#f6e9bd',
    'M11 42Q2 14 37 14Q64 12 64 33Q66 54 37 54L21 66L23 52Q13 49 11 42ZM69 35Q100 33 96 57Q95 72 83 74L87 86L69 77Q38 79 41 60M22 32L50 31M26 39L40 38M58 57H81M58 64H71',
  ],
  [
    'On the streetcar',
    'Find the right stop and ask about fares.',
    'Transit • Beginner',
    '#d7e7f1',
    'M26 71V25Q27 17 66 16Q80 15 81 26L83 69ZM32 28H75L76 51L32 53ZM52 29V52M33 61H41M66 61H76M34 74L15 89M76 74L95 88M25 83H87M50 15L42 7H64L56 15',
  ],
  [
    'At the counter',
    'Exchange a jacket that doesn’t fit.',
    'Shopping • Intermediate',
    '#f3dce4',
    'M23 35L78 30L89 80L27 88ZM28 40L35 82M39 45Q32 11 50 10Q66 11 65 42M46 32Q44 19 53 15M48 54L58 69L72 55L67 46L52 46ZM58 51L60 52',
  ],
]
type Suggestion = { topic: string; focus: string; assisted: number; replies: number }
function ReviewPrompt({ start }: { start: (topic: string) => void }) {
  const { ui, topicLabel } = useLanguage()

  const [tip, setTip] = useState<Suggestion | null>(null)
  useEffect(() => {
    let active = true
    request<Suggestion | null>('{result:suggestion{topic focus assisted replies}}')
      .then((t) => {
        if (active) setTip(t)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  if (!tip) return null
  return (
    <aside className="recommend">
      <div>
        <div className="label">
          <i /> {ui.again} · {topicLabel(tip.topic).split(' · ')[0]}
        </div>
        <p lang="es">{tip.focus}</p>
        {tip.assisted > 0 && (
          <small>
            {ui.lastHints
              .replace('{n}', String(tip.assisted))
              .replace('{total}', String(tip.replies))
              .replace('{unit}', tip.replies === 1 ? ui.reply : ui.replies)}
          </small>
        )}
      </div>
      <button className="ghost" onClick={() => start(tip.topic)}>
        {ui.rehearseAgain} <ArrowRight size={16} />
      </button>
    </aside>
  )
}
export function Library({
  coach,
  stored,
  start,
}: {
  coach: Coach
  stored: unknown
  start: (topic: string) => void
}) {
  const { ui, translate } = useLanguage()

  const [custom, write] = useState('')
  return (
    <section className="library">
      <CoachSelector coach={coach} />
      <h2>
        {ui.what} <em>{ui.rehearse}</em>
      </h2>
      <div className="launch">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (custom.trim().length >= 2) start(custom.trim())
          }}
        >
          <input
            maxLength={280}
            minLength={2}
            required
            value={custom}
            onChange={(e) => write(e.target.value)}
            aria-label={ui.custom}
            placeholder={ui.describe}
          />
          <button
            className="primary"
            disabled={custom.trim().length < 2}
            aria-label={ui.startCustom}
          >
            <ArrowRight size={20} />
          </button>
        </form>
        <button className="primary free" onClick={() => start('Free speech')}>
          <Mic size={19} /> {ui.free}
        </button>
      </div>
      <FirstSteps stored={stored} start={start} />
      <ReviewPrompt start={start} />
      <h3>{ui.everyday}</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {scenes.map(([name, goal, tag, color, path]) => (
          <button
            key={name}
            style={{ backgroundColor: color }}
            className="tile"
            onClick={() => start(name + ' · ' + goal)}
          >
            <div className="row">
              <span className="label">{translate(tag)}</span>
              <ArrowUpRight size={19} />
            </div>
            <svg viewBox="0 0 108 96" width="114" aria-hidden>
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            <strong>{translate(name)}</strong>
            <span>{translate(goal)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
