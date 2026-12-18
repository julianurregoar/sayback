import { usePlaces } from '../components/ui/use-places'
import { QuickCard } from '../components/ui/quick-card'
import { CoachNote } from '../components/ui/coach-photo'
import { useLanguage } from './language'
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
import { auth, request } from './client'
import styles from './warmup.module.css'

export const paths = [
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
  coach,
  initialGoal = -1,
  complete,
  skip,
  back,
}: {
  coach: string
  initialGoal?: number
  complete: (value: Progress) => void
  skip: () => void
  back: () => void
}) {
  const { ui, translate } = useLanguage()

  const [goal, pick] = useState(initialGoal)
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
          <ChevronLeft size={16} /> {ui.back}
        </button>
        <span className="label">
          {!path ? ui.warm : step ? ui.step.replace('{n}', String(index + 1)) : ui.complete}
        </span>
      </div>
      <div className={styles.meter}>
        <span style={{ width: !path ? '12%' : !step ? '100%' : index ? '72%' : '38%' }} />
      </div>
      <CoachNote name={coach}>
        {!path
          ? ui.coachWarmup
          : !step
            ? ui.coachComplete
            : solved
              ? choice === step.correct
                ? ui.coachCorrect
                : ui.coachRetry
              : ui.coachListen}
      </CoachNote>
      {!path ? (
        <>
          <h2>
            {ui.where} <em>{ui.english}</em>
          </h2>
          <p>{ui.pick}</p>
          {paths.map(({ icon: Icon, goal, es }, i) => (
            <button key={goal} className={styles.option} onClick={() => pick(i)}>
              <Icon size={24} />
              <span>
                {translate(goal)}
                <small lang="es">{es}</small>
              </span>
              <ArrowRight size={18} />
            </button>
          ))}
          <button className="quiet mt-4" onClick={skip}>
            {ui.skip}
          </button>
        </>
      ) : step ? (
        <div key={index}>
          <div className="label">
            <i />
            {translate(path.goal)}
          </div>
          <h2 lang="en">{step.question}</h2>
          <div className="flex gap-2">
            <button className="quiet" onClick={listen}>
              <Volume2 size={16} /> {ui.listen}
            </button>
            <button className="quiet" onClick={() => hint([...hints.slice(0, index), true])}>
              <Languages size={16} /> En español
            </button>
          </div>
          {audioError && <small>{ui.noAudio}</small>}
          {hints[index] && <p lang="es">{step.spanish}</p>}
          <p>{ui.which}</p>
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
              <span lang="en">{text}</span>
              {solved && i === step.correct && <CheckCircle2 size={22} />}
            </button>
          ))}
          {solved && (
            <div role="status" className={styles.note}>
              <strong>{choice === step.correct ? ui.right : ui.highlight}</strong>{' '}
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
              {index ? ui.seeProgress : ui.next} <ArrowRight size={17} />
            </button>
          )}
        </div>
      ) : (
        <>
          <h2>
            {ui.two} <em>{ui.practiced}</em>
          </h2>
          <p>
            {ui.score.replace('{n}', String(score(progress)))} ·{' '}
            {progress.hints === 1
              ? ui.oneHint
              : ui.manyHints.replace('{n}', String(progress.hints))}
          </p>
          <div className={styles.note}>
            <strong>{translate(path.goal)}</strong>
            {path.steps.map((s) => (
              <p lang="en" key={s.question}>
                {s.answers[s.correct]}
              </p>
            ))}
          </div>
          <p>{ui.saveNote}</p>
          <button className="primary" onClick={() => complete(progress)}>
            {ui.save} <ArrowRight size={18} />
          </button>
        </>
      )}
    </section>
  )
}

// Only fixed choices and hint counts are stored. Never use profile metadata for authorization.
export function FirstSteps({
  stored,
  start,
  expanded,
  toggle,
  begin,
}: {
  stored: unknown
  expanded: boolean
  toggle: () => void
  begin: () => void
  start: (topic: string) => void
}) {
  const { ui, translate } = useLanguage()

  const [pending, setPending] = useState(readWarmup)
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  const progress = valid(stored) ? stored : pending
  const { refreshActivity } = usePlaces()
  useEffect(() => {
    if (!pending) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        if (!valid(stored)) {
          const { error } = await auth.updateUser({ data: { warmup: pending } })
          if (error) throw error
        }
        if (!active) return
        await request<boolean>('mutation($input:Warmup!){result:finishWarmup(input:$input)}', {
          input: pending,
        })
        if (!active) return
        refreshActivity()
        keepWarmup()
        setPending(undefined)
      } catch {
        if (active) fail(true)
      }
    }, 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [pending, stored, attempt, refreshActivity])
  if (!progress)
    return (
      <QuickCard
        icon={<MessagesSquare size={19} />}
        label={ui.quickWarm}
        detail={ui.twoQuestions}
        onClick={begin}
      />
    )
  const path = paths[progress.goal]
  return (
    <>
      <QuickCard
        icon={<MessagesSquare size={19} />}
        label={ui.quickWarm}
        detail={ui.score.replace('{n}', String(score(progress)))}
        onClick={toggle}
        expanded={expanded}
      />
      {expanded && (
        <aside className="recommend">
          <div>
            <div className="label">
              <CheckCircle2 size={17} /> {ui.complete} · {translate(path.goal)}
            </div>
            <p>
              {ui.twoDone} · {ui.score.replace('{n}', String(score(progress)))}
            </p>
            <details>
              <summary className="cursor-pointer text-sm mt-2">{ui.reviewPhrases}</summary>
              {path.steps.map((s) => (
                <p lang="en" key={s.question}>
                  {s.answers[s.correct]}
                </p>
              ))}
            </details>
            {failed && (
              <button
                className="quiet"
                onClick={() => {
                  fail(false)
                  retry(attempt + 1)
                }}
              >
                {ui.saveFailed}
              </button>
            )}
          </div>
          <button className="ghost" onClick={() => start(path.scene)}>
            {ui.outLoud} <ArrowRight size={16} />
          </button>
        </aside>
      )}{' '}
    </>
  )
}
