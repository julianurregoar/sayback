import { LearnerStories } from './learner-stories'
import { useLanguage } from './language'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  MessagesSquare,
  Languages,
  MessageCircleHeart,
  X,
} from 'lucide-react'
import styles from './landing.module.css'

export const coaches = [
  { name: 'Zoe', style: 'Fun & energetic', greeting: 'Hey you!' },
  { name: 'Oliver', style: 'Calm & clear', greeting: 'Hello!' },
  { name: 'Mia', style: 'Warm & patient', greeting: 'Hi there!' },
  { name: 'James', style: 'Focused & direct', greeting: 'Hey there!' },
  { name: 'Lily', style: 'Easygoing & friendly', greeting: 'Hi!' },
]
export const defaultCoach = coaches[2]
const benefits = [
  {
    icon: MessagesSquare,
    title: 'Real-life conversations',
    detail:
      'Pick a situation, like ordering coffee or meeting a neighbour. Speak out loud or type your replies.',
  },
  {
    icon: Languages,
    title: 'Help in Spanish',
    detail: 'Stuck on a question? See it in Spanish or get the first few words of your reply.',
  },
  {
    icon: MessageCircleHeart,
    title: 'Gentle feedback',
    detail: 'After practice, see what went well and try a more natural way to say something.',
  },
]
export function HowItWorks() {
  const { ui, translate } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button onClick={() => dialog.current?.showModal()}>{ui.howWorks}</button>
      <dialog className={styles.dialog} ref={dialog} aria-label={ui.howWorks}>
        <button aria-label={ui.closeDialog} onClick={() => dialog.current?.close()}>
          <X size={20} />
        </button>
        <h2>{ui.howWorks}</h2>
        {benefits.map(({ icon: Icon, title, detail }) => (
          <div key={title}>
            <Icon />
            <strong>{translate(title)}</strong>
            <p>{translate(detail)}</p>
          </div>
        ))}
      </dialog>
    </>
  )
}
export type Coach = typeof defaultCoach
export function Landing({
  coach,
  select,
  start,
}: {
  coach: Coach
  select: (coach: Coach) => void
  start: (goal?: number) => void
}) {
  const { ui, translate } = useLanguage()
  return (
    <section className={styles.landing}>
      <h1>
        {ui.findCoach}{' '}
        <em>
          {ui.coachTitle}
          <svg aria-hidden="true" viewBox="0 0 160 15" preserveAspectRatio="none">
            <path d="M3 12 Q71 -2 157 7 Q86 4 35 13" fill="currentColor" />
          </svg>
        </em>
      </h1>
      <p>
        {ui.coachIntro}
        <br /> {ui.coachSupport}
      </p>
      <CoachPicker coach={coach} select={select} start={() => start()} action={ui.coachStart} />
      <div className={styles.benefits}>
        {benefits.map(({ icon: Icon, title }) => (
          <span key={title}>
            <Icon size={21} />
            {translate(title)}
          </span>
        ))}
      </div>
      <LearnerStories start={start} />
    </section>
  )
}

export function CoachPicker({
  coach,
  select,
  start,
  action,
  busy = false,
}: {
  coach: Coach
  select: (person: Coach) => void
  start: () => void
  action: string
  busy?: boolean
}) {
  const { ui, translate } = useLanguage()
  const touch = useRef<number | null>(null)
  const player = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const audio = player.current
    return () => audio?.pause()
  }, [])
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)

  function choose(person: Coach) {
    if (busy || person === coach) return
    const audio = player.current!
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    setPlaying(false)
    setFailed(false)
    select(person)
  }
  function preview(person: Coach) {
    if (busy) return
    choose(person)
    const audio = player.current!
    if (!audio.paused) {
      audio.pause()
      return
    }
    if (!audio.hasAttribute('src') || audio.error) {
      audio.src = '/coaches/' + person.name.toLowerCase() + '.mp3'
    }
    setFailed(false)
    audio.play().catch((error) => {
      if (error.name !== 'AbortError') setFailed(true)
    })
  }
  const index = coaches.indexOf(coach)
  function step(delta: number) {
    choose(coaches[(index + delta + coaches.length) % coaches.length])
  }
  return (
    <div
      className={styles.panel}
      role="group"
      aria-label={ui.chooseCoach}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          step(e.key === 'ArrowLeft' ? -1 : 1)
        }
      }}
    >
      <audio
        ref={player}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <div
        className={styles.track}
        onTouchStart={(e) => {
          touch.current = e.touches[0].clientX
        }}
        onTouchEnd={(e) => {
          if (touch.current === null) return
          const dx = e.changedTouches[0].clientX - touch.current
          if (Math.abs(dx) > 45) step(dx < 0 ? 1 : -1)
          touch.current = null
        }}
      >
        {coaches.map((_, i) => {
          const pos = i - Math.floor(coaches.length / 2)
          const person = coaches[(index + pos + coaches.length) % coaches.length]
          const active = pos === 0 && playing
          const Icon = active ? Pause : Play
          const label = (active ? ui.pauseVoice : ui.playVoice).replace('{name}', person.name)
          return (
            <div key={pos} className={styles.person} data-pos={pos}>
              <button
                className={styles.pick}
                aria-pressed={pos === 0}
                onClick={() => choose(person)}
              >
                <span key={person.name} className={styles.photo}>
                  <Image
                    src={'/coaches/' + person.name.toLowerCase() + '.webp'}
                    alt=""
                    width={504}
                    height={504}
                    unoptimized
                    loading="eager"
                    draggable={false}
                  />
                  {pos === 0 && (
                    <span className={styles.bubble} aria-hidden="true">
                      {person.greeting} 👋
                    </span>
                  )}
                </span>
                <span className={styles.caption}>
                  <strong>{person.name}</strong>
                  {translate(person.style)}
                </span>
              </button>
              <button
                className={styles.listen}
                aria-label={label}
                title={label}
                onClick={() => preview(person)}
              >
                <Icon size={17} fill="currentColor" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
      <button className={styles.prev} aria-label={ui.prevCoach} onClick={() => step(-1)}>
        <ChevronLeft size={21} />
      </button>
      <button className={styles.next} aria-label={ui.nextCoach} onClick={() => step(1)}>
        <ChevronRight size={21} />
      </button>
      <div className={styles.dots} aria-hidden="true">
        {coaches.map((c) => (
          <i key={c.name} data-active={c === coach} />
        ))}
      </div>
      {failed && (
        <p role="alert" className="mb-3">
          {ui.audioError}
        </p>
      )}
      <div aria-live="polite">
        <button className={styles.cta} disabled={busy} onClick={start}>
          {action} {coach.name}
          <ArrowRight size={19} />
        </button>
      </div>
    </div>
  )
}
