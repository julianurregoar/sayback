'use client'
import { CoachPhoto, CoachNote } from '../components/ui/coach-photo'
import { coaches } from './coaches'
import { useLanguage } from './language'

import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, RotateCcw, Volume2 } from 'lucide-react'
import type { Entry, Review } from './client'
import { Passport } from '../components/ui/passport'
import styles from './report.module.css'

type Props = {
  coach: string
  entry: Entry
  onRetry: () => void
  onClose: () => void
}

// This exercise tests recall of a specific example, not open-ended fluency.
function words(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/['’]/g, '')
      .match(/[a-z0-9]+/g) ?? []
  )
}

function Correction({ fix }: { fix: Review['corrections'][number] }) {
  const { ui } = useLanguage()

  const [practice, setPractice] = useState(false)
  const [draft, setDraft] = useState('')
  const [checked, setChecked] = useState(false)
  const [reveal, setReveal] = useState(false)
  const [audioError, setAudioError] = useState(false)
  const expected = words(fix.better)
  const entered = words(draft)
  const mismatch = expected.findIndex((word, i) => word !== entered[i])
  const correct = checked && mismatch === -1 && entered.length === expected.length

  function play() {
    if (!window.speechSynthesis) return setAudioError(true)
    setAudioError(false)
    speechSynthesis.cancel()
    const line = new SpeechSynthesisUtterance(fix.better)
    line.lang = 'en-CA'
    line.rate = 0.85
    line.onerror = (e) => {
      if (!['interrupted', 'canceled'].includes(e.error)) setAudioError(true)
    }
    speechSynthesis.speak(line)
  }

  return (
    <article className={styles.card}>
      <span className="label">{ui.said}</span>
      <p className={styles.original}>{fix.said}</p>
      <div className="row">
        <span className="label">{practice ? ui.memory : ui.trySaying}</span>
        <button className="quiet" onClick={play}>
          <Volume2 size={16} /> {ui.listen}
        </button>
      </div>
      {audioError && <p role="alert">{ui.audioRead}</p>}
      {(!practice || reveal || correct) && <p className={styles.improved}>{fix.better}</p>}
      {!practice && (
        <p className={styles.why} lang="es">
          {fix.why}
        </p>
      )}
      {practice && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setChecked(true)
          }}
        >
          <textarea
            rows={2}
            autoFocus
            aria-label={ui.repeat}
            placeholder={ui.typeSentence}
            autoComplete="off"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value)
              setChecked(false)
            }}
          />
          <div aria-live="polite" className={styles.feedback}>
            {correct ? (
              <>
                <Check size={16} /> {ui.remember}
              </>
            ) : (
              checked &&
              (mismatch < 0 ? (
                ui.earlier
              ) : (
                <>
                  {ui.mismatch
                    .replace('{n}', String(mismatch + 1))
                    .replace('{letter}', expected[mismatch][0])}
                </>
              ))
            )}
          </div>
          <div className={styles.actions}>
            {!correct && (
              <button disabled={!draft.trim()} className="ghost">
                {ui.check}
              </button>
            )}
            {!correct && (
              <button type="button" className="quiet" onClick={() => setReveal(!reveal)}>
                {reveal ? ui.hide : ui.show}
              </button>
            )}
            <button type="button" className="quiet" onClick={() => setPractice(false)}>
              {correct ? ui.done : ui.backNotes}
            </button>
          </div>
        </form>
      )}
      {!practice && expected.length > 0 && (
        <button
          className="ghost"
          onClick={() => {
            setPractice(true)
            setReveal(false)
            setChecked(false)
            setDraft('')
          }}
        >
          <RotateCcw size={15} /> {ui.practiceSentence}
        </button>
      )}
    </article>
  )
}

export function Report({ coach, entry, onRetry, onClose }: Props) {
  const { ui, locale, topicLabel } = useLanguage()

  const replies = entry.turns.filter((t) => t.role === 'me')
  const assisted = replies.filter((t) => t.hints).length
  const review = entry.review
  const original = coaches.find((c) => c.name === review?.coach)?.name
  useEffect(() => () => window.speechSynthesis?.cancel(), [entry.id])

  return (
    <section className={styles.report} aria-label={ui.review}>
      <div className="row">
        <button onClick={onClose} className="quiet">
          <ArrowLeft size={16} /> {ui.back}
        </button>
        <time dateTime={entry.created}>
          {new Date(entry.created).toLocaleDateString(locale, { dateStyle: 'medium' })}
        </time>
      </div>
      {original && <CoachNote name={original}>{ui.coachReview}</CoachNote>}
      <h2>
        {ui.notesPrefix} <em>{ui.notes}</em>
      </h2>
      <p>{topicLabel(entry.topic)}</p>
      <Passport coach={coach} practiceId={entry.id} />
      <dl className={styles.counts}>
        {[
          [replies.length, ui.count],
          [replies.length - assisted, ui.yourOwn],
          [assisted, ui.help],
        ].map(([value, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {review && (
        <>
          <div className={styles.strength}>
            <span className="label">
              <Check size={16} /> {ui.worked}
            </span>
            <p lang="es">{review.strength}</p>
          </div>
          {!!review.corrections.length && <h3>{ui.revisit}</h3>}
          {review.corrections.map((fix, i) => (
            <Correction key={entry.id + i} fix={fix} />
          ))}
          <div className={styles.next}>
            <span className="label">
              <ArrowUpRight size={16} /> {ui.nextTime}
            </span>
            <p lang="es">{review.next}</p>
          </div>
        </>
      )}
      <details className={styles.transcript}>
        <summary>
          {ui.full} <ChevronDown size={18} />
        </summary>
        {entry.turns.map((t, i) => (
          <p key={i}>
            <span className="label">
              {t.role === 'coach' ? (
                original ? (
                  <>
                    <CoachPhoto name={original} size={26} />
                    {original}
                  </>
                ) : (
                  ui.partner
                )
              ) : t.hints ? (
                ui.assisted
              ) : (
                ui.you
              )}
            </span>
            {t.text}
          </p>
        ))}
      </details>
      <button className="primary" onClick={onRetry}>
        {ui.coachAgain.replace('{name}', coach)} <RotateCcw size={17} />
      </button>
    </section>
  )
}
