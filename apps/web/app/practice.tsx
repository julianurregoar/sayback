import { useEffect, useRef, useState } from 'react'
import {
  Mic,
  MicOff,
  Keyboard,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  Lightbulb,
  Volume2,
  RotateCcw,
  LoaderCircle,
} from 'lucide-react'
import { type Turn, type Entry, request } from './client'
import { startVoice } from './voice'
import { Orb } from './orb'

type Hint = { translation: string; starter: string; example: string }
const nextLine = (topic: string, turns: Turn[]) =>
  request<string>('mutation($input:Conversation!){result:answer(input:$input)}', {
    input: { topic, turns },
  })
export const fields =
  'id created topic turns{role text hints} review{strength next corrections{said better why}}'

export function Practice({
  topic,
  close,
  done,
}: {
  topic: string
  close: () => void
  done: (entry: Entry) => void
}) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [text, write] = useState(''),
    [busy, task] = useState(''),
    [error, warn] = useState('')
  const [help, show] = useState<Hint | null>(null),
    [depth, reveal] = useState(0)
  const scroll = useRef<HTMLDivElement>(null)
  const free = topic === 'Free speech'
  const [mode, choose] = useState<'choose' | 'voice' | 'text'>('choose')
  const [status, state] = useState(''),
    [muted, pause] = useState(false)
  const [remaining, clock] = useState(300)
  const liveCall = mode === 'voice' && status !== 'Connecting'
  useEffect(() => {
    if (!liveCall) return
    const deadline = Date.now() + 300000
    const interval = setInterval(
      () => clock(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))),
      1000,
    )
    return () => clearInterval(interval)
  }, [liveCall])
  const controller = useRef<AbortController | null>(null)
  const voice = useRef<Awaited<ReturnType<typeof startVoice>> | null>(null)
  const power = useRef(0),
    hintCount = useRef(0)
  function disconnect() {
    controller.current?.abort()
    controller.current = null
    voice.current = null
  }
  useEffect(() => () => controller.current?.abort(), [])
  function useText() {
    disconnect()
    choose('text')
    warn('')
    if (!turns.length) answer()
  }
  async function speak() {
    choose('voice')
    state('Connecting')
    warn('')
    pause(false)
    clock(300)
    const handle = new AbortController()
    controller.current = handle
    function fallback(message: string) {
      if (handle.signal.aborted) return
      disconnect()
      warn(message)
      choose('text')
    }
    try {
      const live = await startVoice(
        topic,
        {
          onLevel: (v) => {
            power.current = v
          },
          onState: state,
          onError: fallback,
          onTurn: (line) => {
            const t = { ...line, hints: line.role === 'me' ? hintCount.current : 0 }
            setTurns((prev) => [...prev, t].slice(-60))
            show(null)
            reveal(0)
            hintCount.current = 0
          },
        },
        handle.signal,
      )
      if (!handle.signal.aborted) voice.current = live
    } catch (e) {
      fallback((e as Error).message)
    }
  }
  function toggleMute() {
    voice.current?.mute(!muted)
    pause(!muted)
  }
  const question = turns.at(-1)
  const cue = muted
    ? 'Tap Resume mic when you’re ready.'
    : status === 'Connecting'
      ? 'Allow microphone access in your browser.'
      : status === 'Speaking'
        ? 'Listen to your partner.'
        : status === 'Thinking'
          ? 'Waiting for your partner…'
          : 'Your turn. Speak, then pause for a reply.'
  const replies = turns.filter((t) => t.role === 'me').length
  const locked = !!busy
  useEffect(() => {
    scroll.current?.scrollTo({ top: scroll.current.scrollHeight, behavior: 'smooth' })
  }, [turns, busy, depth])
  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  async function run(name: string, operation: () => Promise<void>) {
    if (busy) return
    task(name)
    warn('')
    try {
      await operation()
    } catch (e) {
      warn((e as Error).message)
    } finally {
      task('')
    }
  }
  function answer() {
    const line = text.trim()
    if (!line && turns.length) return
    const updated: Turn[] = line ? [...turns, { role: 'me', text: line, hints: depth }] : []
    run('Thinking', async () => {
      const next = await nextLine(topic, updated)
      setTurns([...updated, { role: 'coach', text: next }])
      write('')
      show(null)
      reveal(0)
    })
  }

  function stuck() {
    if (mode === 'voice' && !muted) toggleMute()
    if (help) {
      hintCount.current = Math.min(depth + 1, 3)
      reveal(hintCount.current)
      return
    }
    run('Finding a hint', async () => {
      const tip = await request<Hint>(
        'mutation($input:Conversation!){result:help(input:$input){translation starter example}}',
        { input: { topic, turns } },
      )
      show(tip)
      reveal(1)
      hintCount.current = 1
    })
  }
  function finish() {
    disconnect()
    choose('text')
    run('Reviewing your conversation', async () => {
      const entry = await request<Entry>(
        'mutation($input:Conversation!){result:finish(input:$input){' + fields + '}}',
        { input: { topic, turns } },
      )
      done(entry)
    })
  }
  function replay(line: string) {
    if (mode === 'voice' && !muted) toggleMute()
    if (!window.speechSynthesis) {
      warn('Playback is unavailable in this browser.')
      return
    }
    speechSynthesis.cancel()
    const voice = new SpeechSynthesisUtterance(line)
    voice.lang = 'en-CA'
    voice.rate = 0.85
    speechSynthesis.speak(voice)
  }
  useEffect(() => {
    if (!free) return
    // Delay one tick so Strict Mode's setup/cleanup cycle cannot create a second call.
    const timer = setTimeout(() => void speak(), 0)
    return () => clearTimeout(timer)
  }, [free])
  if (mode === 'choose' && free)
    return (
      <div className="choose">
        <Orb />
        Starting free speech…
      </div>
    )
  if (mode === 'choose')
    return (
      <section className="choose">
        <button className="quiet" onClick={close}>
          <ArrowLeft size={16} /> All situations
        </button>
        <Orb />
        <h2>{topic.split(' · ')[0]}</h2>
        <p>{topic.split(' · ')[1] || 'Rehearse this situation in English.'}</p>
        <div className="flex gap-3 justify-center flex-wrap">
          <button className="primary" onClick={speak}>
            <Mic size={18} /> Start speaking
          </button>
          <button className="ghost" onClick={useText}>
            <Keyboard size={18} /> Use text
          </button>
        </div>
        <div className="voice-tip">
          <Mic size={18} />
          <span>
            Allow your mic, wait for the first question, then answer out loud. No need to press a
            button.
          </span>
        </div>
        <small>
          Up to five minutes of live voice. OpenAI processes your conversation. SayBack saves the
          transcript and feedback when you finish. Avoid sharing private details.
        </small>
      </section>
    )
  return (
    <div className="practice">
      <div className="row">
        <button
          className="quiet"
          disabled={locked}
          onClick={() => {
            if (!replies || confirm('Leave without saving this practice?')) close()
          }}
        >
          <ArrowLeft size={16} /> Leave
        </button>
        <button className="ghost" disabled={!replies || locked} onClick={finish}>
          Finish & review <ArrowRight size={16} />
        </button>
      </div>
      <div className="studio">
        <div className="presence">
          <Orb level={power} />
          <div role="status" className="label">
            <i />
            {busy || (mode === 'voice' ? status : 'Text practice')}
            {liveCall && (
              <span className="tabular-nums">
                · {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')} left
              </span>
            )}
          </div>
          <h2>{topic.split(' · ')[0]}</h2>
          <p>
            {free
              ? 'Talk about anything. Your partner will follow your lead.'
              : topic.split(' · ')[1]}
          </p>
          {mode === 'voice' && (
            <div className="mt-4 flex items-center gap-2">
              <button
                className="primary"
                disabled={!voice.current && status === 'Connecting'}
                onClick={toggleMute}
              >
                {muted ? <Mic size={17} /> : <MicOff size={17} />}
                {muted ? 'Resume mic' : 'Mute mic'}
              </button>
              <button className="quiet" onClick={useText}>
                <Keyboard size={17} /> Use text
              </button>
            </div>
          )}
        </div>
        <div className="dialogue">
          <div className="lines" role="log" aria-label="Transcript" ref={scroll}>
            {mode === 'voice' && !turns.length && (
              <p className="subtle">
                {status === 'Connecting'
                  ? 'Connecting your microphone…'
                  : 'Your partner will speak first. The transcript will appear here.'}
              </p>
            )}
            {turns.map((t, i) => (
              <div key={i} className={'turn ' + t.role}>
                <small>{t.role === 'me' ? 'You' : 'SayBack'}</small>
                <p>{t.text}</p>
                {t.role === 'coach' && (
                  <button className="quiet" onClick={() => replay(t.text)}>
                    <Volume2 size={15} /> Listen
                  </button>
                )}
              </div>
            ))}
            {busy && (
              <div role="status" className="label">
                <LoaderCircle size={16} className="animate-spin" />
                {busy}…
              </div>
            )}
            {help && (
              <section className="hint">
                <small>En español</small>
                <p lang="es">{help.translation}</p>
                {depth >= 2 && (
                  <>
                    <small>Start with</small>
                    <p>{help.starter}</p>
                  </>
                )}
                {depth === 3 && (
                  <>
                    <small>One possible answer</small>
                    <p>{help.example}</p>
                    <button onClick={() => replay(help.example)}>
                      <Volume2 size={16} /> Listen
                    </button>
                  </>
                )}
              </section>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          {mode === 'text' && !turns.length && !busy && (
            <div className="row">
              <button onClick={answer} className="ghost">
                <Keyboard size={15} /> Start text
              </button>
              <button onClick={speak} className="ghost">
                <Mic size={15} /> Retry voice
              </button>
            </div>
          )}
          <div className="row">
            <button
              disabled={locked || question?.role !== 'coach' || depth >= 3}
              className="quiet"
              onClick={stuck}
            >
              <Lightbulb size={17} />
              {
                ['I’m stuck', 'Give me a start', 'Show an example', 'Try it in your own words'][
                  depth
                ]
              }
            </button>
            {mode === 'text' && turns.length >= 3 && question?.role === 'coach' && (
              <button
                className="quiet"
                disabled={locked}
                onClick={() => {
                  setTurns(turns.slice(0, -2))
                  write(turns.at(-2)!.text)
                  show(null)
                  reveal(0)
                }}
              >
                <RotateCcw size={15} /> Retry
              </button>
            )}
          </div>
          {mode === 'voice' ? (
            <p className="subtle text-center">{cue}</p>
          ) : (
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault()
                answer()
              }}
            >
              <input
                aria-label="Your response"
                maxLength={600}
                value={text}
                disabled={locked || !turns.length || turns.length >= 59}
                onChange={(e) => write(e.target.value)}
                placeholder={turns.length >= 59 ? 'Finish to see your review' : 'Type your reply…'}
              />
              <button
                aria-label="Send"
                disabled={locked || !text.trim() || !turns.length}
                className="primary"
              >
                <ArrowUp size={18} />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
