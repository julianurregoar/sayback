import { CoachNote } from './coach-photo'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronRight, X, Stamp as StampIcon } from 'lucide-react'
import { request, SessionError, auth } from '../../app/client'
import { useLanguage } from '../../app/language'
import { scenes } from '../../app/scenes'
import styles from './passport.module.css'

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
type Design = {
  code: string
  title: string
  rule: string
  topic: string
  path: string
  ink: string
  paper: string
}
function Stamp({ design, earned }: { design: Design; earned: boolean }) {
  const { ink, paper, path } = design
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 110 120"
      fill="none"
      stroke="currentColor"
      style={{ color: earned ? ink : '#939087' }}
      className={styles.stamp}
    >
      <rect x="6" y="6" width="98" height="108" fill={earned ? paper : '#f2f0ea'} stroke="none" />
      <rect
        x="6"
        y="6"
        width="98"
        height="108"
        stroke={earned ? paper : '#f2f0ea'}
        strokeWidth="8"
        strokeDasharray="1 9.3"
        strokeLinecap="round"
      />
      <rect
        x="11"
        y="11"
        width="88"
        height="98"
        rx="2"
        strokeWidth="1.6"
        strokeDasharray={earned ? undefined : '4 3'}
      />
      <path d="M18 24h13m48 0h13M18 96h16m42 0h16" />
      <text
        x="55"
        y="27"
        textAnchor="middle"
        fontSize="10"
        fontWeight="650"
        letterSpacing="1"
        stroke="none"
        fill="currentColor"
      >
        TORONTO
      </text>
      <path
        transform="translate(17 28) scale(.7)"
        d={path}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3.5"
      />
      <path
        fill="currentColor"
        stroke="none"
        d="M55 88l2.4 5 5.6.7-4 4 .9 5.3-4.9-2.6-4.9 2.6.9-5.3-4-4 5.6-.7Z"
      />
    </svg>
  )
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
      <button
        className={styles.strip}
        onClick={() => dialog.current?.showModal()}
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
      <dialog ref={dialog} className={styles.book} aria-label={ui.passport}>
        <div className="row">
          <span className="label">
            <StampIcon size={16} />
            {ui.stampTitle}
          </span>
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
              aria-label={d.title + ' · ' + (earned.has(d.code) ? ui.collected : ui.toCollect)}
              onClick={() => pick(d.code)}
            >
              <Stamp design={d} earned={earned.has(d.code)} />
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
