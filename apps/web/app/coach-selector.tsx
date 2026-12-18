import Image from 'next/image'
import { useRef, useState } from 'react'
import { X, ArrowLeftRight } from 'lucide-react'
import { auth } from './client'
import { CoachPicker, type Coach } from './landing'
import { useLanguage } from './language'
import styles from './landing.module.css'

export function CoachSelector({ coach }: { coach: Coach }) {
  const { ui, translate } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const [candidate, select] = useState<Coach>()
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  async function confirm() {
    if (!candidate || saving) return
    setSaving(true)
    setFailed(false)
    try {
      const { error } = await auth.updateUser({ data: { coach: candidate.name } })
      if (error) throw error
      dialog.current?.close()
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <div className="flex items-center gap-3">
        <Image
          className="rounded-full ring-2 ring-white shadow-sm"
          src={'/coaches/' + coach.name.toLowerCase() + '.webp'}
          alt=""
          width={48}
          height={48}
          unoptimized
        />
        <div className="flex-1">
          <div className="font-semibold">{coach.name}</div>
          <div className="text-sm text-stone-600">{translate(coach.style)}</div>
        </div>
        <button
          aria-haspopup="dialog"
          className="ghost"
          onClick={() => {
            select(coach)
            setFailed(false)
            dialog.current?.showModal()
          }}
        >
          <ArrowLeftRight size={16} />
          {ui.changeCoach}
        </button>
      </div>
      <dialog
        className={styles.selector}
        aria-label={ui.chooseCoach}
        ref={dialog}
        onClose={() => select(undefined)}
        onCancel={(event) => {
          if (saving) event.preventDefault()
        }}
      >
        <div className="row">
          <h2>{ui.chooseCoach}</h2>
          <button
            className="quiet"
            disabled={saving}
            aria-label={ui.closeDialog}
            onClick={() => dialog.current?.close()}
          >
            <X size={22} />
          </button>
        </div>
        <p className="text-stone-600">{ui.previewCoach}</p>
        {candidate && (
          <CoachPicker
            coach={candidate}
            select={select}
            start={confirm}
            busy={saving}
            action={saving ? ui.savingCoach : ui.practiceWith}
          />
        )}
        {failed && (
          <p role="alert" className="mt-3">
            {ui.coachFailed}
          </p>
        )}
      </dialog>
    </>
  )
}
