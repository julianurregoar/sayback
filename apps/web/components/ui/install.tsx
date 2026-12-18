'use client'
import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { useLanguage } from '../../app/language'

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

export function InstallFooter() {
  const { ui } = useLanguage()
  const prompt = useRef<InstallPrompt | null>(null)
  const instructions = useRef<HTMLDialogElement>(null)
  const [installed, setInstalled] = useState(false)
  useEffect(() => {
    function available(event: Event) {
      event.preventDefault()
      prompt.current = event as InstallPrompt
    }
    function installed() {
      prompt.current = null
      instructions.current?.close()
      setInstalled(true)
    }
    if ((navigator as Navigator & { standalone?: boolean }).standalone) installed()
    window.addEventListener('beforeinstallprompt', available)
    window.addEventListener('appinstalled', installed)
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      void navigator.serviceWorker.register('/sw.js').catch(() => {
        /* Installation can still use the manifest. */
      })
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', available)
      window.removeEventListener('appinstalled', installed)
    }
  }, [])
  async function install() {
    const native = prompt.current
    prompt.current = null
    if (native) {
      try {
        await native.prompt()
        return
      } catch {
        /* Show browser-specific instructions below. */
      }
    }
    instructions.current?.showModal()
  }
  return (
    <footer className="shell">
      {installed ? (
        'SayBack'
      ) : (
        <button className="quiet install-button" onClick={install}>
          <Download size={16} />
          {ui.install}
        </button>
      )}
      <span>{ui.footer}</span>
      <dialog
        ref={instructions}
        aria-labelledby="install-title"
        className="m-auto w-[90%] max-w-md rounded-3xl bg-[#faf9f5] p-7 text-base text-stone-800 backdrop:bg-black/30"
      >
        <h2 id="install-title" className="text-4xl">
          {ui.install}
        </h2>
        <p className="mt-5">
          <strong>iPhone / iPad</strong>
        </p>
        <p>{ui.appleInstall}</p>
        <p className="mt-4">
          <strong>Chrome / Edge</strong>
        </p>
        <p>{ui.chromeInstall}</p>
        <p className="mt-4 text-sm text-stone-600">{ui.online}</p>
        <button className="primary mt-6" onClick={() => instructions.current?.close()}>
          {ui.done}
        </button>
      </dialog>
    </footer>
  )
}
