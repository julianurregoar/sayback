import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../../app/language'
import { paths } from '../../app/warmup'
import styles from './open-doors.module.css'

export function OpenDoors({ start }: { start: (goal: number) => void }) {
  const { ui } = useLanguage()
  const [selected, select] = useState(0)
  const goals = [
    {
      photo: 'work',
      path: 1,
      label: ui.doorWork,
      title: ui.workTitle,
      story: ui.workStory,
      action: ui.workAction,
    },
    {
      photo: 'friends',
      path: 2,
      label: ui.doorFriends,
      title: ui.friendsTitle,
      story: ui.friendsStory,
      action: ui.friendsAction,
    },
    {
      photo: 'daily',
      path: 0,
      label: ui.doorDaily,
      title: ui.dailyTitle,
      story: ui.dailyStory,
      action: ui.dailyAction,
    },
  ]
  const goal = goals[selected]
  return (
    <section aria-labelledby="doors-title" className={styles.doors}>
      <h2 id="doors-title">{ui.doorsTitle}</h2>
      <p>{ui.doorsIntro}</p>
      <div role="group" aria-labelledby="doors-title" className={styles.choices}>
        {goals.map(({ label, photo }, i) => (
          <button key={photo} aria-pressed={selected === i} onClick={() => select(i)}>
            {label}
          </button>
        ))}
      </div>
      <div className={styles.feature}>
        <div aria-live="polite">
          <h3>{goal.title}</h3>
          <p>{goal.story}</p>
          <p className={styles.prompt}>
            {ui.firstQuestion} <q lang="en">{paths[goal.path].steps[0].question}</q>
          </p>
          <button className="primary" onClick={() => start(goal.path)}>
            {goal.action}
            <ArrowRight size={18} />
          </button>
        </div>
        <Image
          src={'/goals/' + goal.photo + '.webp'}
          alt=""
          width={1280}
          height={720}
          unoptimized
        />
      </div>
    </section>
  )
}
