import { usePlaces } from './use-places'
import Link from 'next/link'
import { ArrowRight, History, LogOut, Flame, House, Check } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useLanguage } from '../../app/language'
import { HowItWorks } from './landing'
import { LanguageSwitch } from './language-switch'
import { Logo } from './logo'

type Props = { onHome: () => void } & (
  | { guest: true; mode: 'home' | 'warm' | 'in' | 'up'; onAuth: () => void }
  | {
      guest: false
      practicing: boolean
      exploring: boolean
      archive: boolean
      onToggleHistory: () => void
      onSignOut: () => void
    }
)

function DailyStreak() {
  const { ui } = useLanguage()
  const { places, streak, activeToday, retry } = usePlaces()
  const ready = !!places?.length
  const label = ready
    ? streak === 1
      ? ui.streakOne
      : ui.streak.replace('{n}', String(streak))
    : places
      ? ui.cityRetryStreak
      : ui.loading
  return (
    <>
      <button className="daily" popoverTarget="streak-info" aria-label={label} title={label}>
        <Flame size={19} strokeWidth={1.9} fill={activeToday ? '#f48335' : '#ffcf91'} aria-hidden />
        <span className="daily-label">{label}</span>
        <span className="daily-number" aria-hidden>
          {ready ? streak : '–'}
        </span>
        {activeToday && <Check className="daily-check" size={15} aria-hidden />}
      </button>
      <div id="streak-info" popover="auto">
        <strong>{label}</strong>
        {ready ? (
          <>
            <p className="my-2 font-medium">
              {activeToday ? ui.streakSaved : streak ? ui.streakDue : ui.streakStart}
            </p>
            <p>{ui.streakRule}</p>
          </>
        ) : places ? (
          <button className="quiet" onClick={retry}>
            {ui.retry}
          </button>
        ) : null}
      </div>
    </>
  )
}

export function Navbar(props: Props) {
  const { ui } = useLanguage()
  const bar = useRef<HTMLElement>(null)
  const practicing = !props.guest && props.practicing
  const landing = props.guest && props.mode === 'home'

  useEffect(() => {
    // The controls can wrap on small screens and when translated.
    const root = document.documentElement
    const observer = new ResizeObserver(([entry]) => {
      root.style.setProperty('--navbar-height', entry.target.getBoundingClientRect().height + 'px')
    })
    observer.observe(bar.current!)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--navbar-height')
    }
  }, [])

  return (
    <header ref={bar} className="sticky top-0 z-30 bg-[var(--paper)]">
      <nav className="shell navbar" data-landing={landing} data-practicing={practicing}>
        <button
          className="logo"
          aria-label={props.guest ? ui.home : undefined}
          disabled={practicing}
          onClick={props.onHome}
        >
          <Logo strokeWidth={props.guest ? 2.6 : 2} />
        </button>
        {landing && <HowItWorks />}
        {!props.guest && <DailyStreak />}
        <LanguageSwitch />
        {props.guest ? (
          <button className="ghost" onClick={props.onAuth}>
            {props.mode === 'in' ? ui.create : ui.signIn} <ArrowRight size={16} />
          </button>
        ) : (
          !practicing && (
            <div className="flex items-center">
              {props.exploring ? (
                <Link className="text-sm px-2" href="/">
                  <House size={17} className="min-[541px]:hidden" aria-hidden />
                  <span className="history-label">{ui.practice}</span>
                </Link>
              ) : (
                <button className="quiet" onClick={props.onToggleHistory}>
                  <History size={17} />
                  <span className="history-label">{props.archive ? ui.practice : ui.history}</span>
                </button>
              )}
              <button
                className="quiet"
                aria-label={ui.signOut}
                title={ui.signOut}
                onClick={props.onSignOut}
              >
                <LogOut size={17} />
              </button>
            </div>
          )
        )}
      </nav>
    </header>
  )
}
