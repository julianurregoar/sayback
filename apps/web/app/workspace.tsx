import { useState, useEffect } from 'react'
import { History, LogOut, Trash2, ChevronRight, AudioLines } from 'lucide-react'
import { Library } from './library'
import { auth, type Entry, request } from './client'
import { Practice, fields } from './practice'
import { Report } from './report'

function Archive({ open, start }: { open: (entry: Entry) => void; start: () => void }) {
  const [list, set] = useState<Entry[]>(),
    [error, warn] = useState('')
  useEffect(() => {
    request<Entry[]>('{result:history{' + fields + '}}')
      .then(set)
      .catch((e) => warn(e.message))
  }, [])
  async function remove(id: string) {
    if (!confirm('Permanently delete this conversation and its feedback?')) return
    try {
      if (await request<boolean>('mutation($id:ID!){result:remove(id:$id)}', { id }))
        set((prev) => prev?.filter((entry) => entry.id !== id))
    } catch (e) {
      warn((e as Error).message)
    }
  }
  return (
    <section className="content">
      <h2>Your conversations</h2>
      <p className="subtle my-5">Revisit your last 30 reviews and practice a phrase again.</p>
      {error ? (
        <p role="alert">{error}</p>
      ) : !list ? (
        <p>Loading…</p>
      ) : !list.length ? (
        <div className="py-10">
          <h3>Your first review will appear here.</h3>
          <button className="primary" onClick={start}>
            Choose a situation
          </button>
        </div>
      ) : null}
      {list?.map((entry) => (
        <div key={entry.id} className="row border-b border-stone-300 py-4">
          <button className="flex-1 min-w-0 text-left" onClick={() => open(entry)}>
            <span className="flex-1 min-w-0">
              <span className="block truncate text-lg">{entry.topic.split(' · ')[0]}</span>
              <span className="subtle">
                {new Date(entry.created).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })}{' '}
                · {entry.turns.filter((t) => t.role === 'me').length} replies
              </span>
            </span>
            <ChevronRight size={19} />
          </button>
          <button
            className="quiet"
            aria-label={'Delete ' + entry.topic}
            onClick={() => remove(entry.id)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </section>
  )
}
export function Workspace({ stored }: { stored: unknown }) {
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
        <button className="logo" disabled={!!topic} onClick={home}>
          <AudioLines size={29} />
          SayBack
        </button>
        {!topic && (
          <nav className="flex items-center">
            <button
              className="quiet"
              onClick={() => {
                home()
                show(!archive)
              }}
            >
              <History size={17} />
              {archive ? 'Practice' : 'History'}
            </button>
            <button
              className="quiet"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => auth.signOut()}
            >
              <LogOut size={17} />
            </button>
          </nav>
        )}
      </header>
      {topic ? (
        <Practice
          topic={topic}
          close={home}
          done={(value) => {
            start('')
            open(value)
          }}
        />
      ) : entry ? (
        <Report
          entry={entry}
          onClose={() => open(undefined)}
          onRetry={() => {
            start(entry.topic)
            open(undefined)
          }}
        />
      ) : archive ? (
        <Archive open={open} start={home} />
      ) : (
        <Library stored={stored} start={start} />
      )}
    </main>
  )
}
