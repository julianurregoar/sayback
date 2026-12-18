'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, RotateCcw, Volume2 } from 'lucide-react'
import type { Entry, Review } from './client'
import styles from './report.module.css'

type Props = {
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
      <span className="label">You said</span>
      <p className={styles.original}>{fix.said}</p>
      <div className="row">
        <span className="label">{practice ? 'Write the example from memory' : 'Try saying'}</span>
        <button className="quiet" onClick={play}>
          <Volume2 size={16} /> Listen
        </button>
      </div>
      {audioError && <p role="alert">Audio unavailable. You can still read the example.</p>}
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
            aria-label="Repeat the English example"
            placeholder="Type the sentence…"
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
                <Check size={16} /> You remembered it.
              </>
            ) : (
              checked &&
              (mismatch < 0 ? (
                'The example ends a little earlier.'
              ) : (
                <>
                  Listen again. Check word {mismatch + 1}, starting with “{expected[mismatch][0]}”.
                </>
              ))
            )}
          </div>
          <div className={styles.actions}>
            {!correct && (
              <button disabled={!draft.trim()} className="ghost">
                Check sentence
              </button>
            )}
            {!correct && (
              <button type="button" className="quiet" onClick={() => setReveal(!reveal)}>
                {reveal ? 'Hide' : 'Show'} example
              </button>
            )}
            <button type="button" className="quiet" onClick={() => setPractice(false)}>
              {correct ? 'Done' : 'Back to notes'}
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
          <RotateCcw size={15} /> Practice sentence
        </button>
      )}
    </article>
  )
}

export function Report({ entry, onRetry, onClose }: Props) {
  const replies = entry.turns.filter((t) => t.role === 'me')
  const assisted = replies.filter((t) => t.hints).length
  const review = entry.review
  useEffect(() => () => window.speechSynthesis?.cancel(), [entry.id])

  return (
    <section className={styles.report} aria-label="Conversation review">
      <div className="row">
        <button onClick={onClose} className="quiet">
          <ArrowLeft size={16} /> Back
        </button>
        <time dateTime={entry.created}>
          {new Date(entry.created).toLocaleDateString('en-CA', { dateStyle: 'medium' })}
        </time>
      </div>
      <h2>
        Practice <em>notes</em>
      </h2>
      <p>{entry.topic}</p>
      <dl className={styles.counts}>
        {[
          [replies.length, 'Replies'],
          [replies.length - assisted, 'On your own'],
          [assisted, 'With help'],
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
              <Check size={16} /> What worked
            </span>
            <p lang="es">{review.strength}</p>
          </div>
          {!!review.corrections.length && <h3>Sentences to revisit</h3>}
          {review.corrections.map((fix, i) => (
            <Correction key={entry.id + i} fix={fix} />
          ))}
          <div className={styles.next}>
            <span className="label">
              <ArrowUpRight size={16} /> Next time
            </span>
            <p lang="es">{review.next}</p>
          </div>
        </>
      )}
      <details className={styles.transcript}>
        <summary>
          Full transcript <ChevronDown size={18} />
        </summary>
        {entry.turns.map((t, i) => (
          <p key={i}>
            <span className="label">
              {t.role === 'coach' ? 'Partner' : t.hints ? 'You · with help' : 'You'}
            </span>
            {t.text}
          </p>
        ))}
      </details>
      <button className="primary" onClick={onRetry}>
        Try this conversation again <RotateCcw size={17} />
      </button>
    </section>
  )
}
