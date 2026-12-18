import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { useLanguage } from './language'
import { paths } from './warmup'
import styles from './learner-stories.module.css'

export function LearnerStories({ start }: { start: (goal: number) => void }) {
  const { ui } = useLanguage()
  const stories = [
    {
      portrait: 'sofia',
      title: ui.coffeeStory,
      lesson: ui.coffeeLesson,
      action: ui.tryCoffee,
      goal: 0,
      step: 0,
    },
    {
      portrait: 'mateo',
      title: ui.interviewStory,
      lesson: ui.interviewLesson,
      action: ui.tryInterview,
      goal: 1,
      step: 0,
    },
    {
      portrait: 'elena',
      title: ui.neighbourStory,
      lesson: ui.neighbourLesson,
      action: ui.neighbour,
      goal: 2,
      step: 1,
    },
  ]
  return (
    <section aria-labelledby="progress-title" className={styles.stories}>
      <h2 id="progress-title">{ui.progressHeading}</h2>
      <p>{ui.progressNote}</p>
      <div className={styles.grid}>
        {stories.map(({ portrait, title, lesson, action, goal, step }) => {
          const { answers, correct } = paths[goal].steps[step]
          return (
            <article key={portrait}>
              <Image
                src={'/learners/' + portrait + '.webp'}
                width={104}
                height={104}
                alt=""
                unoptimized
              />
              <h3>{title}</h3>
              <p>{lesson}</p>
              <dl>
                <dt>{ui.firstAttempt}</dt>
                <dd lang="en">“{answers[1 - correct]}”</dd>
                <dt>{ui.afterPractice}</dt>
                <dd lang="en">“{answers[correct]}”</dd>
              </dl>
              <button onClick={() => start(goal)}>
                {action}
                <ArrowRight size={16} />
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}
