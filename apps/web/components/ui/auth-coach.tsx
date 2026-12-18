import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Play, Pause } from 'lucide-react'
import { coaches, type Coach } from '../../app/coaches'
import { useLanguage } from '../../app/language'
import styles from './auth-coach.module.css'

export function AuthCoach({ coach, select }: { coach: Coach; select?: (person: Coach) => void }) {
  const { ui, translate } = useLanguage()
  const player = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const audio = player.current
    return () => audio?.pause()
  }, [])
  function step(delta: number) {
    select?.(coaches[(coaches.indexOf(coach) + delta + coaches.length) % coaches.length])
  }
  function listen() {
    const audio = player.current!
    if (!audio.paused) return audio.pause()
    setFailed(false)
    audio.play().catch((error) => {
      if (error.name !== 'AbortError') setFailed(true)
    })
  }
  const src = '/coaches/' + coach.name.toLowerCase()
  const Icon = playing ? Pause : Play
  return (
    <aside className={styles.card} aria-label={ui.coachProfile}>
      <audio
        ref={player}
        preload="none"
        src={src + '.mp3'}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <div className={styles.portrait}>
        <Image src={src + '.webp'} alt="" width={504} height={504} unoptimized priority />
        <span lang="en">{coach.greeting} 👋</span>
      </div>
      <div className={styles.caption} aria-live="polite">
        <strong>{coach.name}</strong>
        <span>{translate(coach.style)}</span>
      </div>
      <button
        className={styles.preview}
        onClick={listen}
        aria-label={(playing ? ui.pauseVoice : ui.playVoice).replace('{name}', coach.name)}
      >
        <Icon size={16} fill="currentColor" /> <span>{playing ? ui.pausePreview : ui.listen}</span>
      </button>
      {select && (
        <div className={styles.arrows}>
          <button onClick={() => step(-1)} aria-label={ui.prevCoach}>
            <ChevronLeft size={19} />
          </button>
          <button onClick={() => step(1)} aria-label={ui.nextCoach}>
            <ChevronRight size={19} />
          </button>
        </div>
      )}
      {failed && <div role="alert">{ui.audioError}</div>}
    </aside>
  )
}
