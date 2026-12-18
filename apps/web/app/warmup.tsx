import { useState, useEffect } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  CheckCircle2,
  Coffee,
  BriefcaseBusiness,
  MessagesSquare,
  Languages,
  Volume2,
} from 'lucide-react'
import { auth } from './client'
import styles from './warmup.module.css'

const paths = [
  {
    goal: 'Everyday errands',
    es: 'Pedir algo en una cafetería',
    icon: Coffee,
    scene: 'Coffee run · Order your usual and ask for a change.',
    steps: [
      {
        question: 'Hi! What can I get you?',
        spanish: '¿Qué te sirvo?',
        answers: ['I’d like a small coffee, please.', 'I’d like a coffee small, please.'],
        correct: 0,
        why: 'En inglés, el tamaño va antes de la cosa. Di “a small coffee”.',
      },
      {
        question: 'Would you like anything else?',
        spanish: '¿Quieres algo más?',
        answers: ['No, nothing more I want.', 'That’s all, thank you.'],
        correct: 1,
        why: '“That’s all, thank you” es una forma natural y amable de terminar tu pedido.',
      },
    ],
  },
  {
    goal: 'Work and interviews',
    es: 'Hablar de mi experiencia',
    icon: BriefcaseBusiness,
    scene: 'First interview · Tell a hiring manager about yourself.',
    steps: [
      {
        question: 'Where did you work before?',
        spanish: '¿Dónde trabajaste antes?',
        answers: ['I work at a bookstore last year.', 'I worked at a bookstore last year.'],
        correct: 1,
        why: '“Last year” indica que la acción terminó. Usa el pasado “worked”.',
      },
      {
        question: 'What did you enjoy about it?',
        spanish: '¿Qué te gustaba de ese trabajo?',
        answers: ['I enjoyed helping people.', 'I enjoyed to help people.'],
        correct: 0,
        why: 'Después de “enjoy” usamos el verbo con “-ing”. Por eso decimos “enjoyed helping”.',
      },
    ],
  },
  {
    goal: 'Meeting people',
    es: 'Conocer a alguien nuevo',
    icon: MessagesSquare,
    scene: 'Meet a neighbour · Introduce yourself and make small talk.',
    steps: [
      {
        question: 'Have you lived here long?',
        spanish: '¿Hace mucho que vives aquí?',
        answers: ['I moved here two weeks ago.', 'I moved here since two weeks.'],
        correct: 0,
        why: 'Usa “ago” para decir cuánto tiempo ha pasado desde que te mudaste.',
      },
      {
        question: 'Want to grab a coffee sometime?',
        spanish: '¿Te gustaría tomar un café algún día?',
        answers: ['Yes, I would like very.', 'I’d love to. When are you free?'],
        correct: 1,
        why: '“I’d love to” expresa entusiasmo. Una pregunta ayuda a mantener la conversación.',
      },
    ],
  },
]
export type Progress = { goal: number; answers: number[]; hints: number }
function valid(value: unknown): value is Progress {
  const v = value as Progress
  return (
    !!v &&
    Number.isInteger(v.goal) &&
    !!paths[v.goal] &&
    Array.isArray(v.answers) &&
    v.answers.length === 2 &&
    v.answers.every((x) => x === 0 || x === 1) &&
    Number.isInteger(v.hints) &&
    v.hints >= 0 &&
    v.hints <= 2
  )
}
const key = 'sayback.warmup.v1'
export function readWarmup(): Progress | undefined {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (draft?.expires > Date.now() && valid(draft.value)) return draft.value
  } catch {
    // Private browsing may block storage. Email signup still accepts in-memory progress.
  }
}
export function keepWarmup(value?: Progress) {
  try {
    if (!value) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, JSON.stringify({ value, expires: Date.now() + 3600000 }))
  } catch {
    // Private browsing may block storage. Email signup still accepts in-memory progress.
  }
}
function score(p: Progress) {
  return p.answers.filter((x, i) => paths[p.goal].steps[i].correct === x).length
}
export function Warmup({
  complete,
  skip,
  back,
}: {
  complete: (value: Progress) => void
  skip: () => void
  back: () => void
}) {
  const [goal, pick] = useState(-1)
  const [answers, answer] = useState<number[]>([])
  const [hints, hint] = useState<boolean[]>([])
  const [audioError, audio] = useState(false)
  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  const path = paths[goal]
  const index = answers.length
  const step = path?.steps[index]
  const [choice, select] = useState<number>()
  const progress = { goal, answers, hints: hints.filter(Boolean).length }
  const solved = choice !== undefined
  function listen() {
    if (!window.speechSynthesis) {
      audio(true)
      return
    }
    speechSynthesis.cancel()
    const line = new SpeechSynthesisUtterance(step.question)
    line.lang = 'en-CA'
    line.rate = 0.86
    line.onerror = (e) => {
      if (!['canceled', 'interrupted'].includes(e.error)) audio(true)
    }
    speechSynthesis.speak(line)
  }
  function previous() {
    if (!path) return back()
    select(undefined)
    if (index > 0) {
      answer(answers.slice(0, -1))
      hint(hints.slice(0, index - 1))
    } else {
      pick(-1)
      hint([])
    }
  }
  return (
    <section className={styles.warm}>
      <div className="row">
        <button className="quiet" onClick={previous}>
          <ChevronLeft size={16} /> Back
        </button>
        <span className="label">
          {!path ? 'Quick warm-up' : step ? 'Reply ' + (index + 1) + ' of 2' : 'Warm-up complete'}
        </span>
      </div>
      <div className={styles.meter}>
        <span style={{ width: !path ? '12%' : !step ? '100%' : index ? '72%' : '38%' }} />
      </div>
      {!path ? (
        <>
          <h2>
            Where do you need <em>English?</em>
          </h2>
          <p>Pick a situation and try two quick replies. No account needed yet.</p>
          {paths.map(({ icon: Icon, goal, es }, i) => (
            <button key={goal} className={styles.option} onClick={() => pick(i)}>
              <Icon size={24} />
              <span>
                {goal}
                <small lang="es">{es}</small>
              </span>
              <ArrowRight size={18} />
            </button>
          ))}
          <button className="quiet mt-4" onClick={skip}>
            Skip warm-up
          </button>
        </>
      ) : step ? (
        <div key={index}>
          <div className="label">
            <i />
            {path.goal}
          </div>
          <h2>{step.question}</h2>
          <div className="flex gap-2">
            <button className="quiet" onClick={listen}>
              <Volume2 size={16} /> Listen
            </button>
            <button className="quiet" onClick={() => hint([...hints.slice(0, index), true])}>
              <Languages size={16} /> En español
            </button>
          </div>
          {audioError && <small>Audio unavailable. Read the question above.</small>}
          {hints[index] && <p lang="es">{step.spanish}</p>}
          <p>Which reply sounds more natural?</p>
          {step.answers.map((text, i) => (
            <button
              key={text}
              className={styles.option}
              disabled={solved}
              data-state={
                !solved ? '' : i === step.correct ? 'correct' : choice === i ? 'retry' : ''
              }
              onClick={() => select(i)}
            >
              <span>{text}</span>
              {solved && i === step.correct && <CheckCircle2 size={22} />}
            </button>
          ))}
          {solved && (
            <div role="status" className={styles.note}>
              <strong>
                {choice === step.correct ? 'That’s right.' : 'Try the highlighted reply.'}
              </strong>{' '}
              <span lang="es">{step.why}</span>
            </div>
          )}
          {solved && (
            <button
              className="primary"
              onClick={() => {
                window.speechSynthesis?.cancel()
                answer([...answers, choice])
                select(undefined)
                hint([!!hints[0], !!hints[1]])
              }}
            >
              {index ? 'See my progress' : 'Next question'} <ArrowRight size={17} />
            </button>
          )}
        </div>
      ) : (
        <>
          <h2>
            Two replies <em>practiced.</em>
          </h2>
          <p>
            {score(progress)} of 2 correct · {progress.hints}{' '}
            {progress.hints === 1 ? 'translation' : 'translations'} used
          </p>
          <div className={styles.note}>
            <strong>{path.goal}</strong>
            {path.steps.map((s) => (
              <p key={s.question}>{s.answers[s.correct]}</p>
            ))}
          </div>
          <p>
            Save these phrases to your account and try the same situation in a live conversation.
          </p>
          <button className="primary" onClick={() => complete(progress)}>
            Save my progress <ArrowRight size={18} />
          </button>
        </>
      )}
    </section>
  )
}

// Only fixed choices and hint counts are stored. Never use profile metadata for authorization.
export function FirstSteps({ stored, start }: { stored: unknown; start: (topic: string) => void }) {
  const [pending, setPending] = useState(readWarmup)
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  const progress = valid(stored) ? stored : pending
  useEffect(() => {
    if (!pending) return
    if (valid(stored)) {
      keepWarmup()
      return
    }
    let active = true
    const timer = setTimeout(() => {
      auth
        .updateUser({ data: { warmup: pending } })
        .then(({ error }) => {
          if (!active) return
          if (error) fail(true)
          else {
            keepWarmup()
            setPending(undefined)
          }
        })
        .catch(() => {
          if (active) fail(true)
        })
    }, 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [pending, stored, attempt])
  if (!progress) return null
  const path = paths[progress.goal]
  return (
    <aside className="recommend">
      <div>
        <div className="label">
          <CheckCircle2 size={17} /> Warm-up complete · {path.goal}
        </div>
        <p>2 replies practiced · {score(progress)} of 2 correct</p>
        <details>
          <summary className="cursor-pointer text-sm mt-2">Review phrases</summary>
          {path.steps.map((s) => (
            <p key={s.question}>{s.answers[s.correct]}</p>
          ))}
        </details>
        {failed && !valid(stored) && (
          <button
            className="quiet"
            onClick={() => {
              fail(false)
              retry(attempt + 1)
            }}
          >
            Couldn’t save. Retry
          </button>
        )}
      </div>
      <button className="ghost" onClick={() => start(path.scene)}>
        Practice out loud <ArrowRight size={16} />
      </button>
    </aside>
  )
}
