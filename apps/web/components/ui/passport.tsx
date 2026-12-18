import { CoachNote } from './coach-photo'
import type { Place } from './city-map'
import dynamic from 'next/dynamic'
import { MapPinned, BookOpen } from 'lucide-react'
import { Stamp, type Design } from './stamp'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronRight, X, Stamp as StampIcon } from 'lucide-react'
import { request, SessionError, auth } from '../../app/client'
import { useLanguage } from '../../app/language'
import { scenes } from '../../app/scenes'
import styles from './passport.module.css'

const City = dynamic(() => import('./city').then((module) => module.City), { ssr: false })
type Award = { code: string; earnedAt: string; practiceId: string }
type Collection = { stamps: Award[]; latestTopic: string | null }
const codes = ['coffee', 'apartment', 'job', 'neighbour', 'streetcar', 'counter']
const inks = ['#9a4520', '#306044', '#59358a', '#845318', '#28567a', '#963e63']
const paths = {
  first:
    'M12 20Q14 11 26 12L82 11Q94 12 94 25L93 55Q91 66 79 65L47 66L26 82L28 65Q13 65 12 54ZM32 35V45M42 29V50M53 21V56M64 33V46M74 29V51',
  repeat:
    'M18 40Q31 5 67 16Q84 21 88 40M74 34L89 42L95 25M91 53Q78 91 39 79Q24 75 18 56M12 71L17 54L33 62M45 31L69 47L45 62Z',
  five: 'M21 68L12 47Q10 37 20 40L32 51L25 21Q26 11 34 18L44 40L42 10Q46 1 52 12L56 38L61 12Q68 4 70 17L68 42L79 25Q89 21 86 34L78 65Q66 88 41 83ZM36 53Q54 47 58 66',
  free: 'M40 22Q40 7 54 7Q68 7 68 23L67 46Q65 59 54 59Q40 59 40 45ZM28 41Q27 72 54 72Q80 71 80 40M54 72V86M40 87H69M41 25H50M41 35H51M17 21L24 29M86 27L94 18',
}
export function Passport({
  coach,
  start,
  practiceId,
}: {
  coach: string
  start?: (topic: string) => void
  practiceId?: string
}) {
  const { ui, translate, locale } = useLanguage()
  const [places, setPlaces] = useState<Place[]>()
  const [visible, setVisible] = useState(false)
  const [reload, refresh] = useState(0)
  useEffect(() => {
    if (!visible) return
    let active = true
    request<Place[]>('{result:city{code name lat lng radius visited}}')
      .then((rows) => {
        if (active) setPlaces(rows)
      })
      .catch(() => {
        if (active) setPlaces([])
      })
    return () => {
      active = false
    }
  }, [visible, reload])
  const visited = new Set(places?.filter((p) => p.visited).map((p) => p.code))
  const [city, showCity] = useState(false)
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
  if (failed)
    return (
      <div className={styles.strip}>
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
  if (!data)
    return (
      <div className={styles.strip} role="status">
        <StampIcon size={22} />
        <span>
          {ui.passport} · {ui.loading}
        </span>
      </div>
    )
  const fallback = data.latestTopic ?? scenes[0][0] + ' · ' + scenes[0][1]
  const designs: Design[] = [
    {
      code: 'first',
      title: ui.stampFirst,
      rule: ui.firstRule,
      topic: fallback,
      path: paths.first,
      ink: '#64409d',
      paper: '#e8defb',
    },
    ...scenes.map(([name, goal, , paper, path], i) => ({
      code: codes[i],
      title: translate(name),
      rule: ui.sceneRule.replace('{topic}', translate(name)),
      topic: name + ' · ' + goal,
      path,
      ink: inks[i],
      paper,
    })),
    {
      code: 'free',
      title: ui.stampFree,
      rule: ui.freeRule,
      topic: 'Free speech',
      path: paths.free,
      ink: '#2c635f',
      paper: '#cbeee7',
    },
    {
      code: 'repeat',
      title: ui.stampRepeat,
      rule: ui.repeatRule,
      topic: fallback,
      path: paths.repeat,
      ink: '#994e34',
      paper: '#ffdcca',
    },
    {
      code: 'five',
      title: ui.stampFive,
      rule: ui.fiveRule,
      topic: fallback,
      path: paths.five,
      ink: '#394e96',
      paper: '#dce6ff',
    },
  ]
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
  return (
    <>
      <div className={styles.route}>
        <button
          className={styles.strip}
          onClick={() => {
            setVisible(true)
            dialog.current?.showModal()
          }}
          aria-haspopup="dialog"
        >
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
        <button
          className={styles.explore}
          aria-haspopup="dialog"
          onClick={() => {
            setVisible(true)
            showCity(true)
            dialog.current?.showModal()
          }}
        >
          <MapPinned size={21} />
          {ui.cityTitle}
        </button>
      </div>
      <dialog
        ref={dialog}
        className={styles.book}
        data-city={city}
        aria-label={city ? ui.cityTitle : ui.passport}
        onClose={() => {
          setVisible(false)
          showCity(false)
        }}
      >
        <div className="row">
          <span className="label">
            <StampIcon size={16} />
            {ui.stampTitle}
          </span>
          <button className="quiet ml-auto" onClick={() => showCity(!city)}>
            {city ? <BookOpen size={16} /> : <MapPinned size={16} />}
            {city ? ui.cityAlbum : ui.cityTitle}
          </button>
          <button
            className="quiet"
            aria-label={ui.closeDialog}
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <div className={styles.title}>{city ? ui.cityTitle : ui.passport}</div>
        {city ? (
          <City
            designs={designs}
            places={places}
            retry={() => {
              setPlaces(undefined)
              refresh((n) => n + 1)
            }}
            update={(code, visited) =>
              setPlaces((list) => list?.map((p) => (p.code === code ? { ...p, visited } : p)))
            }
            selected={selected || 'first'}
            select={pick}
            start={
              start
                ? (topic) => {
                    dialog.current?.close()
                    start(topic)
                  }
                : undefined
            }
          />
        ) : (
          <>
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
          </>
        )}
      </dialog>
    </>
  )
}
