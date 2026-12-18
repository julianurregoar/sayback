import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Logo } from '../components/ui/logo'
import { CoachNote, CoachPhoto } from '../components/ui/coach-photo'
import { coaches, type Coach } from './coaches'
import { LanguageSwitch } from '../components/ui/language-switch'
import { useLanguage } from './language'
import { useState, useEffect } from 'react'
import { History, LogOut, Trash2, ChevronRight } from 'lucide-react'
import { Library } from './library'
import { auth, type Entry, request } from './client'
import { Practice, fields } from './practice'
import { Report } from './report'

function Archive({
  coach,
  open,
  start,
}: {
  coach: string
  open: (entry: Entry) => void
  start: () => void
}) {
  const { ui, locale, topicLabel, message } = useLanguage()

  const [list, set] = useState<Entry[]>(),
    [error, warn] = useState('')
  useEffect(() => {
    request<Entry[]>('{result:history{' + fields + '}}')
      .then(set)
      .catch((e) => warn(e.message))
  }, [])
  async function remove(id: string) {
    if (!confirm(ui.deleteConfirm)) return
    try {
      if (await request<boolean>('mutation($id:ID!){result:remove(id:$id)}', { id }))
        set((prev) => prev?.filter((entry) => entry.id !== id))
    } catch (e) {
      warn((e as Error).message)
    }
  }
  return (
    <section className="content">
      {!!list?.length && <CoachNote name={coach}>{ui.coachArchive}</CoachNote>}
      <h2>{ui.archive}</h2>
      <p className="subtle my-5">{ui.last30}</p>
      {error ? (
        <p role="alert">{message(error)}</p>
      ) : !list ? (
        <p>{ui.loading}</p>
      ) : !list.length ? (
        <div className="py-10">
          <CoachNote name={coach}>{ui.empty}</CoachNote>
          <button className="primary" onClick={start}>
            {ui.choose}
          </button>
        </div>
      ) : null}
      {list?.map((entry) => (
        <div key={entry.id} className="row border-b border-stone-300 py-4">
          <button className="flex-1 min-w-0 text-left" onClick={() => open(entry)}>
            {entry.review?.coach && coaches.some((c) => c.name === entry.review?.coach) && (
              <CoachPhoto name={entry.review.coach} size={36} />
            )}
            <span className="flex-1 min-w-0">
              <span className="block truncate text-lg">
                {topicLabel(entry.topic).split(' · ')[0]}
              </span>
              <span className="subtle">
                {entry.review?.coach && entry.review.coach + ' · '}
                {new Date(entry.created).toLocaleDateString(locale, {
                  month: 'short',
                  day: 'numeric',
                })}{' '}
                · {entry.turns.filter((t) => t.role === 'me').length}{' '}
                {entry.turns.filter((t) => t.role === 'me').length === 1 ? ui.reply : ui.replies}
              </span>
            </span>
            <ChevronRight size={19} />
          </button>
          <button
            className="quiet"
            aria-label={ui.deleteLabel + ' ' + topicLabel(entry.topic)}
            onClick={() => remove(entry.id)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </section>
  )
}
const City = dynamic(() => import('../components/ui/city').then((m) => m.City), { ssr: false })
export function Workspace({
  coach,
  stored,
  exploring,
}: {
  exploring: boolean
  coach: Coach
  stored: unknown
}) {
  const { ui } = useLanguage()

  const router = useRouter()
  const [topic, start] = useState(''),
    [entry, open] = useState<Entry>(),
    [archive, show] = useState(false)
  function home() {
    start('')
    open(undefined)
    show(false)
  }
  return (
    <main className="shell">
      <header>
        <button
          className="logo"
          disabled={!!topic}
          onClick={exploring ? () => router.push('/') : home}
        >
          <Logo />
        </button>
        <LanguageSwitch />
        {!topic && (
          <nav className="flex items-center">
            {exploring ? (
              <Link className="text-sm px-2" href="/">
                {ui.practice}
              </Link>
            ) : (
              <button
                className="quiet"
                onClick={() => {
                  home()
                  show(!archive)
                }}
              >
                <History size={17} />
                <span className="history-label">{archive ? ui.practice : ui.history}</span>
              </button>
            )}
            <button
              className="quiet"
              aria-label={ui.signOut}
              title={ui.signOut}
              onClick={() => auth.signOut()}
            >
              <LogOut size={17} />
            </button>
          </nav>
        )}
      </header>
      {topic ? (
        <Practice
          coach={coach.name}
          topic={topic}
          close={home}
          done={(value) => {
            start('')
            open(value)
          }}
        />
      ) : entry ? (
        <Report
          coach={coach.name}
          entry={entry}
          onClose={() => open(undefined)}
          onRetry={() => {
            start(entry.topic)
            open(undefined)
          }}
        />
      ) : exploring ? (
        <City start={start} />
      ) : archive ? (
        <Archive coach={coach.name} open={open} start={home} />
      ) : (
        <Library history={() => show(true)} coach={coach} stored={stored} start={start} />
      )}
    </main>
  )
}
