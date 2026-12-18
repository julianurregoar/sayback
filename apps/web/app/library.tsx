import { QuickCard } from '../components/ui/quick-card'
import { BookOpen } from 'lucide-react'
import { ExploreBanner } from '../components/ui/explore-banner'
import { CoachSelector } from '../components/ui/coach-selector'
import type { Coach } from './coaches'
import { useLanguage } from './language'
import { FirstSteps, Warmup, keepWarmup } from './warmup'
import { useState, useEffect } from 'react'
import { request } from './client'
import { Mic, ArrowUpRight, ArrowRight } from 'lucide-react'
import { scenes } from './scenes'
import { Passport } from '../components/ui/passport'
type Suggestion = { topic: string; focus: string; assisted: number; replies: number }
function ReviewPrompt({
  start,
  expanded,
  toggle,
  history,
}: {
  start: (topic: string) => void
  expanded: boolean
  toggle: () => void
  history: () => void
}) {
  const { ui, topicLabel } = useLanguage()

  const [tip, setTip] = useState<Suggestion | null>(null)
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      void request<Suggestion | null>('{result:suggestion{topic focus assisted replies}}')
        .then((t) => {
          if (active) setTip(t)
        })
        .catch(() => {})
    }, 0)
    return () => {
      clearTimeout(timer)
      active = false
    }
  }, [])
  return (
    <>
      <QuickCard
        icon={<BookOpen size={19} />}
        label={ui.quickReview}
        detail={tip ? topicLabel(tip.topic).split(' · ')[0] : ui.archive}
        expanded={tip ? expanded : undefined}
        onClick={tip ? toggle : history}
      />
      {tip && expanded && (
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
      )}{' '}
    </>
  )
}
export function Library({
  coach,
  stored,
  history,
  start,
}: {
  coach: Coach
  stored: unknown
  history: () => void
  start: (topic: string) => void
}) {
  const { ui, translate } = useLanguage()

  const [active, open] = useState<'warm' | 'review' | 'begin'>()
  const [custom, write] = useState('')
  if (active === 'begin')
    return (
      <Warmup
        coach={coach.name}
        complete={(progress) => {
          keepWarmup(progress)
          open('warm')
        }}
        skip={() => open(undefined)}
        back={() => open(undefined)}
      />
    )
  return (
    <section className="library">
      <CoachSelector coach={coach} />
      <ExploreBanner />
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
      <div className="quick-cards">
        <Passport compact coach={coach.name} start={start} />
        <FirstSteps
          stored={stored}
          start={start}
          expanded={active === 'warm'}
          toggle={() => open(active === 'warm' ? undefined : 'warm')}
          begin={() => {
            open('begin')
            window.scrollTo(0, 0)
          }}
        />
        <ReviewPrompt
          start={start}
          history={history}
          expanded={active === 'review'}
          toggle={() => open(active === 'review' ? undefined : 'review')}
        />
      </div>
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
