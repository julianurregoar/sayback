import { Streak } from './city-collection'
import { usePlaces } from './use-places'
import Link from 'next/link'
import { ArrowUpRight, MapPinned } from 'lucide-react'
import { useLanguage } from '../../app/language'
import { Stamp } from './stamp'
import { useStampDesigns } from './stamp-designs'
import styles from './explore-banner.module.css'

export function ExploreBanner() {
  const { ui } = useLanguage()
  const { places, streak } = usePlaces()
  const count = places?.filter((p) => p.visited).length ?? 0
  const designs = useStampDesigns()
  return (
    <Link
      href="/explore"
      aria-label={ui.cityTitle}
      aria-describedby="city-summary"
      className={styles.banner}
    >
      <div>
        <div className={styles.title}>
          <MapPinned size={27} />
          {ui.cityTitle}
        </div>
        <p id="city-summary" className="flex flex-wrap items-center gap-x-3">
          {(count || streak) && places
            ? ui.cityProgress
                .replace('{count}', String(count))
                .replace('{total}', String(places.length))
            : ui.cityTeaser}
          {(count > 0 || streak > 0) && <Streak days={streak} />}
        </p>
      </div>
      <div className={styles.art} aria-hidden>
        <svg
          viewBox="0 0 300 130"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <circle cx="110" cy="65" r="44" fill="#fff4c9" stroke="none" />
          <path d="M0 115h30V87h17v13h8V66h13v40h12l7-58h-4l-5-7 10-3 2-30 2 30 10 3-5 7h-4l7 58h6q28-39 58 0h9V62h16v42h6V78h26v37h68M81 42h18M47 121h139M106 111h60" />
          <path strokeDasharray="4 5" d="M2 56q55-59 119 5t151-24" />
        </svg>
        {designs
          .filter((d) => ['coffee', 'streetcar'].includes(d.code))
          .map((d) => (
            <Stamp key={d.code} design={d} earned />
          ))}
      </div>
      <span>
        <ArrowUpRight size={22} />
      </span>
    </Link>
  )
}
