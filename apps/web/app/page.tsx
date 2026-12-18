'use client'
import { Warmup, keepWarmup, readWarmup, type Progress } from './warmup'
import { Workspace } from './workspace'
import { useState, useEffect } from 'react'
import { ArrowRight, AudioLines, ChevronLeft, LoaderCircle } from 'lucide-react'
import { auth } from './client'
import { Orb } from './orb'
import type { Session } from '@supabase/supabase-js'

export function Logo() {
  return (
    <span className="logo">
      <AudioLines size={29} strokeWidth={2.6} />
      SayBack
    </span>
  )
}

export default function Page() {
  const [google, enableGoogle] = useState(false)
  const [session, user] = useState<Session | null | undefined>()
  const [mode, set] = useState<'in' | 'up' | 'warm' | 'home'>('home')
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
    window.addEventListener('pageshow', restored)
    return () => window.removeEventListener('pageshow', restored)
  }, [])
  useEffect(() => {
    const sub = auth.onAuthStateChange((event, session) => {
      user(session)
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
  function change(next: typeof mode) {
    if (next === 'home' || next === 'warm') {
      keepWarmup()
      setDraft(undefined)
    }
    alert('')
    set(next)
  }
  if (session) return <Workspace key={session.user.id} stored={session.user.user_metadata.warmup} />
  return (
    <main className="shell">
      <header>
        <button aria-label="Home" onClick={() => change('home')}>
          <Logo />
        </button>
        <button className="ghost" onClick={() => change(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? 'Create account' : 'Sign in'} <ArrowRight size={16} />
        </button>
      </header>
      {mode === 'warm' ? (
        <Warmup
          back={() => change('home')}
          skip={() => change('up')}
          complete={(value) => {
            keepWarmup(value)
            setDraft(value)
            change('up')
          }}
        />
      ) : (
        <section className="hero">
          {mode === 'home' ? (
            <article>
              <div className="label">
                <i /> English conversation practice
              </div>
              <h1>
                Find your words.
                <br />
                <em>Find your confidence.</em>
              </h1>
              <p>
                Rehearse real conversations in English. Get a little help in Spanish when you’re
                stuck, then try again in your own words.
              </p>
              <button className="primary" onClick={() => change('warm')}>
                Start practicing <ArrowRight size={19} />
              </button>
            </article>
          ) : (
            <form
              key={mode}
              className="auth"
              aria-busy={busy}
              onSubmit={async (e) => {
                e.preventDefault()
                const form = new FormData(e.currentTarget)
                const credentials = {
                  email: String(form.get('email')).trim(),
                  password: String(form.get('password')),
                }
                wait(true)
                alert('')
                try {
                  const { data, error } =
                    mode === 'in'
                      ? await auth.signInWithPassword(credentials)
                      : await auth.signUp({
                          ...credentials,
                          options: { data: draft ? { warmup: draft } : {} },
                        })
                  if (error) throw error
                  if (!data.session) alert('Check your email to confirm your account.')
                  else set('home')
                } catch (e) {
                  alert((e as Error).message)
                } finally {
                  wait(false)
                }
              }}
            >
              <button type="button" className="quiet" onClick={() => change('home')}>
                <ChevronLeft size={15} /> Back
              </button>
              <h2>
                {mode === 'in'
                  ? 'Welcome back.'
                  : draft
                    ? 'Save your progress.'
                    : 'Let’s get talking.'}
              </h2>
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
                    Continue with Google
                  </button>
                  <span className="text-center text-sm text-stone-500">or use your email</span>
                </>
              )}
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  minLength={mode === 'up' ? 8 : 1}
                  name="password"
                  autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'up' ? 'At least 8 characters' : 'Your password'}
                  required
                />
              </label>
              {error && <p role="alert">{error}</p>}
              <button className="primary" disabled={busy}>
                {busy ? (
                  <LoaderCircle className="animate-spin" />
                ) : mode === 'in' ? (
                  'Sign in'
                ) : (
                  'Create account'
                )}{' '}
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                className="quiet"
                onClick={() => change(mode === 'in' ? 'up' : 'in')}
              >
                {mode === 'in' ? 'New here? Create an account' : 'Already registered? Sign in'}
              </button>
            </form>
          )}
          <aside>
            <Orb />
          </aside>
        </section>
      )}
      <footer>
        SayBack <span>Made in Toronto · English / Español</span>
      </footer>
    </main>
  )
}
