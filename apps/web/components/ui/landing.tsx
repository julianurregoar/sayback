import { OpenDoors } from './open-doors'
import { ComingSoon } from './coming-soon'
import { useRef } from 'react'
import { MessagesSquare, Languages, MessageCircleHeart, X } from 'lucide-react'
import type { Coach } from '../../app/coaches'
import { useLanguage } from '../../app/language'
import { CoachPicker } from './coach-picker'
import { LearnerStories } from './learner-stories'
import styles from './landing.module.css'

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
      <OpenDoors start={start} />
      <ComingSoon />
    </section>
  )
}
