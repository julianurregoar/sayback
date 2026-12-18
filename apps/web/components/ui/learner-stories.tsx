import Image from 'next/image'
import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { useLanguage } from '../../app/language'
import { paths } from '../../app/warmup'
import styles from './learner-stories.module.css'

export function LearnerStories({ start }: { start: (goal: number) => void }) {
  const { ui } = useLanguage()
  const [goal, choose] = useState(0)
  const examples = [
    { portrait: 'sofia', name: 'Sofía', action: ui.tryCoffee, step: 0 },
    { portrait: 'mateo', name: 'Mateo', action: ui.tryInterview, step: 0 },
    { portrait: 'elena', name: 'Elena', action: ui.neighbour, step: 1 },
  ]
  const { action, step } = examples[goal]
  const { answers, correct } = paths[goal].steps[step]
  return (
    <section className={styles.stories} aria-labelledby="progress-title">
      <h2 id="progress-title">{ui.progressHeading}</h2>
      <div className={styles.choices}>
        {examples.map(({ portrait, name }, i) => (
          <button key={name} aria-pressed={goal === i} onClick={() => choose(i)}>
            <Image
              src={'/learners/' + portrait + '.webp'}
              alt=""
              width={56}
              height={56}
              unoptimized
            />
            {name}
          </button>
        ))}
      </div>
      <div aria-live="polite" className={styles.example}>
        <div>
          <span className="sr-only">{ui.firstAttempt}</span>
          <s lang="en">{answers[1 - correct]}</s>
        </div>
        <div className={styles.better}>
          <Check size={19} />
          <span className="sr-only">{ui.afterPractice}</span>
          <span lang="en">{answers[correct]}</span>
        </div>
      </div>
      <button className="ghost bg-white" onClick={() => start(goal)}>
        {action}
        <ArrowRight size={16} />
      </button>
    </section>
  )
}
