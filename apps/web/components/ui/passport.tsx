import { QuickCard } from './quick-card'
import { CoachNote } from './coach-photo'
import Link from 'next/link'
import { MapPinned } from 'lucide-react'
import { Stamp } from './stamp'
import { useStampDesigns } from './stamp-designs'
import { usePlaces } from './use-places'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronRight, X, Stamp as StampIcon } from 'lucide-react'
import { request, SessionError, auth } from '../../app/client'
import { useLanguage } from '../../app/language'
import styles from './passport.module.css'

type Award = { code: string; earnedAt: string; practiceId: string }
type Collection = { stamps: Award[]; latestTopic: string | null }
export function Passport({
  coach,
  start,
  practiceId,
  compact = false,
}: {
  coach: string
  start?: (topic: string) => void
  practiceId?: string
  compact?: boolean
}) {
  const { ui, locale } = useLanguage()
  const [visible, setVisible] = useState(false)
  const { places } = usePlaces(visible)
  const visited = new Set(places?.filter((p) => p.visited).map((p) => p.code))

  const dialog = useRef<HTMLDialogElement>(null)
  const [data, setData] = useState<Collection>()
  const [selected, pick] = useState('')
  const [attempt, retry] = useState(0)
  const [failed, fail] = useState<'session' | 'network'>()
  useEffect(() => {
    let live = true
    const timer = setTimeout(() => {
      void request<Collection>('{result:passport{latestTopic stamps{code earnedAt practiceId}}}')
        .then((value) => {
          if (live) setData(value)
        })
        .catch((error) => {
          if (live) fail(error instanceof SessionError ? 'session' : 'network')
        })
    }, 0)
    return () => {
      clearTimeout(timer)
      live = false
    }
  }, [attempt])
  const designs = useStampDesigns(data?.latestTopic)
  if (failed)
    return (
      <div
        className={styles.strip}
        style={compact ? { gridColumn: '1 / -1', marginTop: 0 } : undefined}
      >
        <StampIcon size={24} />
        <div className="flex-1">
          <strong>{ui.passport}</strong>
          <div role="status">{failed === 'session' ? ui.session : ui.passportUnavailable}</div>
        </div>
        {failed === 'session' ? (
          <button
            className="ghost"
            onClick={async () => {
              const { error } = await auth.signOut({ scope: 'local' })
              if (!error) window.dispatchEvent(new Event('sayback:signin'))
            }}
          >
            {ui.signIn}
          </button>
        ) : (
          <button
            className="ghost"
            onClick={() => {
              fail(undefined)
              retry(attempt + 1)
            }}
          >
            {ui.retry}
          </button>
        )}
      </div>
    )
  if (!data && compact)
    return (
      <div
        role="status"
        className="flex items-center justify-center rounded-2xl border border-stone-200 text-xs text-stone-500"
      >
        {ui.loading}
      </div>
    )
  if (!data)
    return (
      <div className={styles.strip} role="status">
        <StampIcon size={22} />
        <span>
          {ui.passport} · {ui.loading}
        </span>
      </div>
    )
  const earned = new Map(data.stamps.map((s) => [s.code, s]))
  const here = practiceId
    ? designs.filter((d) => earned.get(d.code)?.practiceId === practiceId)
    : []
  const remaining = designs.filter((d) => !earned.has(d.code))
  const current = designs.find((d) => d.code === selected) ?? here[0] ?? remaining[0] ?? designs[0]
  const award = earned.get(current.code)
  const count = ui.stampCount
    .replace('{count}', String(earned.size))
    .replace('{total}', String(designs.length))
  const preview = here.length
    ? here
    : data.stamps.length
      ? data.stamps.slice(-3).flatMap((s) => designs.filter((d) => d.code === s.code))
      : designs.slice(0, 3)
  function showPassport() {
    setVisible(true)
    dialog.current?.showModal()
  }
  return (
    <>
      {compact ? (
        <QuickCard
          dialog
          name={ui.passport + ' · ' + count}
          icon={<StampIcon size={19} />}
          label={ui.quickPassport}
          detail={count}
          onClick={showPassport}
        />
      ) : (
        <button className={styles.strip} onClick={showPassport} aria-haspopup="dialog">
          <span className={styles.stack} data-earned={!!here.length}>
            {preview.map((d) => (
              <Stamp key={d.code} design={d} earned />
            ))}
          </span>
          <span className="flex-1">
            <strong>{here.length ? ui.stampHere : ui.passport}</strong>
            <span className={styles.detail}>
              {here.length
                ? here.map((d) => d.title).join(' · ')
                : !earned.size
                  ? ui.stampIntro
                  : !remaining.length
                    ? ui.stampAll
                    : ui.stampMore}
            </span>
          </span>
          <span className={styles.total}>
            {count}
            <ChevronRight size={16} />
          </span>
        </button>
      )}
      <dialog
        ref={dialog}
        className={styles.book}
        aria-label={ui.passport}
        onClose={() => setVisible(false)}
      >
        <div className="row">
          <span className="label">
            <StampIcon size={16} />
            {ui.stampTitle}
          </span>
          <Link
            href={'/explore?stamp=' + current.code}
            className="ml-auto inline-flex items-center gap-1 text-sm text-green-900"
            onClick={() => dialog.current?.close()}
          >
            <MapPinned size={16} />
            {ui.cityTitle}
          </Link>
          <button
            className="quiet"
            aria-label={ui.closeDialog}
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <div className={styles.title}>{ui.passport}</div>
        <div className={styles.progress}>
          <progress value={earned.size} max={designs.length} aria-label={ui.passport} />
          {count}
        </div>
        <div className={styles.grid}>
          {designs.map((d) => (
            <button
              key={d.code}
              aria-pressed={d === current}
              aria-label={
                d.title +
                ' · ' +
                (earned.has(d.code) ? ui.collected : ui.toCollect) +
                (visited.has(d.code) ? ' · ' + ui.cityCollected : '')
              }
              onClick={() => pick(d.code)}
            >
              <Stamp design={d} earned={earned.has(d.code) || visited.has(d.code)} />
              {visited.has(d.code) && (
                <span className={styles.seal} title={ui.cityCollected}>
                  <MapPinned size={15} />
                </span>
              )}
              {d.title}
            </button>
          ))}
        </div>
        <div className={styles.info} aria-live="polite">
          <div className="flex-1">
            <strong>
              {current.title} ·{' '}
              {award
                ? new Date(award.earnedAt).toLocaleDateString(locale, { dateStyle: 'medium' })
                : ui.toCollect}
            </strong>
            <div>{current.rule}</div>
            {visited.has(current.code) && (
              <div className="mt-1 text-green-800">
                {ui.cityCollected} · {places?.find((p) => p.code === current.code)?.name}
              </div>
            )}
          </div>
          {start && (
            <button
              className="primary"
              onClick={() => {
                dialog.current?.close()
                start(current.topic)
              }}
            >
              {ui.stampStart}
              <ArrowRight size={15} />
            </button>
          )}
        </div>
        <CoachNote name={coach}>
          {earned.size === designs.length ? ui.stampAll : ui.coachPassport}
        </CoachNote>
        <div className={styles.note}>{ui.stampNote}</div>
      </dialog>
    </>
  )
}
