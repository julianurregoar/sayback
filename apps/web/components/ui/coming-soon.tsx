import Image from 'next/image'
import { useLanguage } from '../../app/language'
import styles from './coming-soon.module.css'

const assistants = [
  { name: 'ChatGPT', icon: 'openai' },
  { name: 'Claude', icon: 'claude-color' },
  { name: 'Gemini', icon: 'gemini-color' },
]

export function ComingSoon() {
  const { ui } = useLanguage()
  return (
    <section className={styles.preview} aria-labelledby="ai-title">
      <span>{ui.aiSoon}</span>
      <h2 id="ai-title">{ui.aiTitle}</h2>
      <p>{ui.aiIntro}</p>
      <ul>
        {assistants.map(({ name, icon }) => (
          <li key={name}>
            <Image
              src={'/integrations/' + icon + '.svg'}
              alt=""
              width={36}
              height={36}
              unoptimized
            />
            {name}
          </li>
        ))}
      </ul>
    </section>
  )
}
