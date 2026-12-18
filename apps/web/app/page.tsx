'use client'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import { coaches, defaultCoach } from './coaches'
import { HowItWorks, Landing } from '../components/ui/landing'
import { LanguageSwitch } from '../components/ui/language-switch'
import { useLanguage } from './language'
import { Warmup, keepWarmup, readWarmup, type Progress } from './warmup'
import { Workspace } from './workspace'
import { useState, useEffect } from 'react'
import { ArrowRight, ChevronLeft, LoaderCircle } from 'lucide-react'
import { auth } from './client'
import { AuthCoach } from '../components/ui/auth-coach'
import { useForm } from 'react-hook-form'
import type { Session } from '@supabase/supabase-js'
import { Logo } from '../components/ui/logo'

export default function Page() {
  const { ui, message } = useLanguage()

  const { register, handleSubmit, reset } = useForm<{ email: string; password: string }>({
    shouldUnregister: true,
  })
  const [coach, select] = useState(defaultCoach)
  useEffect(() => {
    try {
      const saved = localStorage.getItem('sayback.coach')
      const match = coaches.find((c) => c.name === saved)
      if (match) queueMicrotask(() => select(match))
    } catch {
      /* Storage can be blocked by browser settings. */
    }
  }, [])
  const [google, enableGoogle] = useState(false)
  const [session, user] = useState<Session | null | undefined>()
  const exploring = usePathname() === '/explore'
  const [mode, set] = useState<'in' | 'up' | 'warm' | 'home'>(exploring ? 'in' : 'home')
  const [initialGoal, setGoal] = useState<number>()
  const [draft, setDraft] = useState<Progress>()
  const [busy, wait] = useState(false),
    [error, alert] = useState('')
  useEffect(() => {
    fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + '/auth/v1/settings', {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    })
      .then((res) => res.json())
      .then((config) => enableGoogle(Boolean(config.external?.google)))
      .catch(() => {})
    const rejected = [location.search, location.hash.slice(1)].some((value) => {
      const params = new URLSearchParams(value)
      return params.has('error') || params.has('error_description')
    })
    const pending = readWarmup()
    if (pending)
      queueMicrotask(() => {
        setDraft(pending)
        set('up')
      })
    if (rejected) {
      queueMicrotask(() => {
        set('in')
        alert('Google sign-in did not finish. Try again or use your email.')
      })
      history.replaceState(history.state, '', location.pathname)
    }
    // Browsers may restore this page, including its disabled submit button, on Back.
    const restored = () => wait(false)
    const signIn = () => set('in')
    window.addEventListener('sayback:signin', signIn)
    window.addEventListener('pageshow', restored)
    return () => {
      window.removeEventListener('sayback:signin', signIn)
      window.removeEventListener('pageshow', restored)
    }
  }, [])
  useEffect(() => {
    const sub = auth.onAuthStateChange((event, session) => {
      user(session)
      const savedCoach = coaches.find((c) => c.name === session?.user.user_metadata.coach)
      if (savedCoach) remember(savedCoach)
      if (event === 'SIGNED_OUT') {
        keepWarmup()
        setDraft(undefined)
        wait(false)
        alert('')
        set('home')
      }
    }).data.subscription
    return () => sub.unsubscribe()
  }, [])
  function remember(person: typeof defaultCoach) {
    select(person)
    try {
      localStorage.setItem('sayback.coach', person.name)
    } catch {
      /* Session only. */
    }
  }
  function change(next: typeof mode) {
    if (next === 'home' || next === 'warm') {
      keepWarmup()
      setDraft(undefined)
    }
    alert('')
    reset()
    remember(coach)
    set(next)
  }
  if (session)
    return (
      <Workspace
        exploring={exploring}
        coach={coaches.find((c) => c.name === session.user.user_metadata.coach) ?? coach}
        key={session.user.id}
        stored={session.user.user_metadata.warmup}
      />
    )
  return (
    <main className="shell">
      <header>
        <button aria-label={ui.home} onClick={() => change('home')}>
          <span className="logo">
            <Logo strokeWidth={2.6} />
          </span>
        </button>
        {mode === 'home' && <HowItWorks />}
        <LanguageSwitch />
        <button className="ghost" onClick={() => change(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? ui.create : ui.signIn} <ArrowRight size={16} />
        </button>
      </header>
      {mode === 'warm' ? (
        <Warmup
          coach={coach.name}
          initialGoal={initialGoal}
          back={() => change('home')}
          skip={() => change('up')}
          complete={(value) => {
            keepWarmup(value)
            setDraft(value)
            change('up')
          }}
        />
      ) : mode === 'home' ? (
        <Landing
          coach={coach}
          select={select}
          start={(goal) => {
            setGoal(goal)
            change('warm')
            window.scrollTo(0, 0)
          }}
        />
      ) : (
        <section className="hero">
          <form
            key={mode}
            className="auth"
            aria-busy={busy}
            onSubmit={handleSubmit(async ({ email, password }) => {
              const credentials = { email: email.trim(), password }
              wait(true)
              alert('')
              try {
                const { data, error } =
                  mode === 'in'
                    ? await auth.signInWithPassword(credentials)
                    : await auth.signUp({
                        ...credentials,
                        options: {
                          data: { coach: coach.name, ...(draft ? { warmup: draft } : {}) },
                        },
                      })
                if (error) throw error
                if (!data.session) alert('Check your email to confirm your account.')
                else {
                  reset()
                  set('home')
                }
              } catch (e) {
                alert((e as Error).message)
              } finally {
                wait(false)
              }
            })}
          >
            <button type="button" className="quiet" onClick={() => change('home')}>
              <ChevronLeft size={15} /> {ui.back}
            </button>
            <h2>
              {mode === 'in'
                ? ui.welcome
                : draft
                  ? ui.saveTitle
                  : ui.practiceWith + ' ' + coach.name}
            </h2>
            <p className="auth-context">
              {mode === 'in'
                ? ui.resumeCoach
                : (draft ? ui.keepCoach : ui.createCoach).replace('{name}', coach.name)}
            </p>
            {google && (
              <>
                <button
                  type="button"
                  className="ghost bg-white"
                  disabled={busy}
                  onClick={async () => {
                    wait(true)
                    alert('')
                    try {
                      const { error } = await auth.signInWithOAuth({
                        provider: 'google',
                        options: { redirectTo: location.origin + '/' },
                      })
                      if (error) throw error
                    } catch {
                      alert('Could not open Google. Try email instead.')
                      wait(false)
                    }
                  }}
                >
                  <Image src="/icons/google.svg" width={20} height={20} alt="" unoptimized />
                  {ui.google}
                </button>
                <span className="text-center text-sm text-stone-500">{ui.orEmail}</span>
              </>
            )}
            <label>
              {ui.email}
              <input
                type="email"
                {...register('email')}
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>
            <label>
              {ui.password}
              <input
                type="password"
                minLength={mode === 'up' ? 8 : 1}
                {...register('password')}
                autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                placeholder={mode === 'up' ? ui.minPassword : ui.yourPassword}
                required
              />
            </label>
            {error && <p role="alert">{message(error)}</p>}
            <button className="primary" disabled={busy}>
              {busy ? (
                <LoaderCircle className="animate-spin" />
              ) : mode === 'in' ? (
                ui.signIn
              ) : (
                ui.create
              )}{' '}
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => change(mode === 'in' ? 'up' : 'in')}
            >
              {mode === 'in' ? ui.newHere : ui.registered}
            </button>
          </form>
          <AuthCoach
            key={mode + coach.name}
            coach={coach}
            select={mode === 'up' && !busy ? remember : undefined}
          />
        </section>
      )}
    </main>
  )
}
