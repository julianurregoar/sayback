'use client'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import en from './locales/en.json'
import es from './locales/es.json'

const dictionaries = { en, es } satisfies Record<string, typeof en>
type Locale = keyof typeof dictionaries
const Language = createContext({
  locale: 'en' as Locale,
  change: (_locale: Locale) => {
    void _locale
  },
})
const preference = 'sayback.language'
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en')
  useEffect(() => {
    let initial = navigator.language.startsWith('es') ? 'es' : 'en'
    try {
      initial = localStorage.getItem(preference) || initial
    } catch {
      /* Storage is optional. */
    }
    if (initial === 'es') queueMicrotask(() => setLocale('es'))
  }, [])
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = dictionaries[locale].title
  }, [locale])
  function change(next: Locale) {
    setLocale(next)
    try {
      localStorage.setItem(preference, next)
    } catch {
      /* Keep the choice for this session. */
    }
  }
  return <Language.Provider value={{ locale, change }}>{children}</Language.Provider>
}

// Voice events, stored topics and server errors use stable English values.
const keys = new Map(Object.entries(en).map(([k, v]) => [v, k as keyof typeof en]))
export function useLanguage() {
  const { locale, change } = useContext(Language)
  const ui = dictionaries[locale]
  function translate(value: string) {
    const key = keys.get(value)
    return key ? ui[key] : value
  }
  function topicLabel(value: string) {
    if (value === en.free) return ui.free
    if (keys.get(value)?.startsWith('city')) return translate(value)
    const [name, goal] = value.split(' · ')
    if (
      !goal ||
      ![en.coffee, en.apartment, en.job, en.neighbour, en.streetcar, en.counter].includes(name)
    )
      return value
    return translate(name) + ' · ' + translate(goal)
  }
  function message(value: string) {
    return locale === 'en' || keys.has(value) ? translate(value) : ui.unknown
  }
  return { ui, locale, change, translate, topicLabel, message }
}
export function LanguageSwitch() {
  const { locale, change, ui } = useLanguage()
  return (
    <div className="language" role="group" aria-label={ui.language}>
      {(['en', 'es'] as const).map((code) => (
        <button
          key={code}
          lang={code}
          aria-label={code === 'en' ? 'English' : 'Español'}
          aria-pressed={locale === code}
          onClick={() => change(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
