'use client'
import { useLanguage } from '../../app/language'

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
