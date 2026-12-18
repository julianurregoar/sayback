import { CoachPhoto } from '../components/ui/coach-photo'
import { useLanguage } from './language'
import { useCallback, useEffect, useRef, useState } from 'react'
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
import { Orb } from '../components/ui/orb'

type Hint = { translation: string; starter: string; example: string }
const nextLine = (topic: string, turns: Turn[], coach: string) =>
  request<string>('mutation($input:Conversation!){result:answer(input:$input)}', {
    input: { topic, turns, coach },
  })
export const fields =
  'id created topic turns{role text hints} review{coach strength next corrections{said better why}}'

export function Practice({
  coach,
  topic,
  close,
  done,
}: {
  topic: string
  coach: string
  close: () => void
  done: (entry: Entry) => void
}) {
  const { ui, translate, topicLabel, message } = useLanguage()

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
  const [blocked, block] = useState(false)
  const [deadline, setDeadline] = useState(0)
  const [remaining, clock] = useState(300)
  const waiting = status === 'Connecting' || status === 'Reconnecting'
  const unavailable = status === 'Voice paused'
  const liveCall = mode === 'voice' && !!deadline && !unavailable
  useEffect(() => {
    if (!liveCall) return
    const interval = setInterval(
      () => clock(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))),
      1000,
    )
    return () => clearInterval(interval)
  }, [liveCall, deadline])
  const voice = useRef<ReturnType<typeof startVoice> | null>(null)
  const power = useRef(0),
    hintCount = useRef(0)
  function disconnect() {
    voice.current?.stop()
    voice.current = null
  }
  useEffect(() => disconnect, [])
  function useText() {
    disconnect()
    choose('text')
    warn('')
    if (!turns.length) answer()
  }
  const speak = useCallback(
    (history: Turn[] = []) => {
      disconnect()
      window.speechSynthesis?.cancel()
      choose('voice')
      state('Connecting')
      warn('')
      pause(false)
      block(false)
      clock(300)
      setDeadline(0)
      voice.current = startVoice(
        topic,
        {
          onLevel: (v) => {
            power.current = v
          },
          onPlaybackBlocked: block,
          onReady: () => setDeadline(Date.now() + 300000),
          onState: state,
          onError: (reason) => {
            state('Voice paused')
            block(false)
            warn(reason)
          },
          onTurn: (line) => {
            const t = { ...line, hints: line.role === 'me' ? hintCount.current : 0 }
            setTurns((prev) => [...prev, t].slice(-60))
            show(null)
            reveal(0)
            hintCount.current = 0
          },
        },
        history,
        coach,
      )
    },
    [topic, coach],
  )
  function toggleMute() {
    voice.current?.mute(!muted)
    pause(!muted)
  }
  const question = turns.at(-1)
  const cue =
    status === 'Reconnecting'
      ? ui.reconnectTip
      : muted
        ? ui.resumeTip
        : status === 'Connecting'
          ? ui.allow
          : status === 'Speaking'
            ? ui.listenTip
            : status === 'Thinking'
              ? ui.waiting
              : ui.yourTurn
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
      const next = await nextLine(topic, updated, coach)
      setTurns([...updated, { role: 'coach', text: next }])
      write('')
      show(null)
      reveal(0)
    })
  }

  function stuck() {
    if (mode === 'voice' && !unavailable && !muted) toggleMute()
    if (help) {
      hintCount.current = Math.min(depth + 1, 3)
      reveal(hintCount.current)
      return
    }
    run('Finding a hint', async () => {
      const tip = await request<Hint>(
        'mutation($input:Conversation!){result:help(input:$input){translation starter example}}',
        { input: { topic, turns, coach } },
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
        { input: { topic, turns, coach } },
      )
      done(entry)
    })
  }
  function replay(line: string) {
    if (mode === 'voice' && !unavailable && !muted) toggleMute()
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
  }, [free, speak])
  const portrait = <CoachPhoto name={coach} size={504} className="coach-photo" />
  if (mode === 'choose' && free)
    return (
      <div className="choose">
        <Orb>{portrait}</Orb>
        {ui.starting}
      </div>
    )
  if (mode === 'choose')
    return (
      <section className="choose">
        <button className="quiet" onClick={close}>
          <ArrowLeft size={16} /> {ui.all}
        </button>
        <Orb>{portrait}</Orb>
        <div className="label justify-center">
          {ui.practiceWith} {coach}
        </div>
        <h2>{topicLabel(topic).split(' · ')[0]}</h2>
        <p>{topicLabel(topic).split(' · ')[1] || ui.rehearseTip}</p>
        <div className="flex gap-3 justify-center flex-wrap">
          <button className="primary" onClick={() => speak(turns)}>
            <Mic size={18} /> {ui.speak}
          </button>
          <button className="ghost" onClick={useText}>
            <Keyboard size={18} /> {ui.text}
          </button>
        </div>
        <div className="voice-tip">
          <Mic size={18} />
          <span>{ui.micTip}</span>
        </div>
        <small>{ui.privacy}</small>
      </section>
    )
  return (
    <div className="practice">
      <div className="row">
        <button
          className="quiet"
          disabled={locked}
          onClick={() => {
            if (!replies || confirm(ui.leaveConfirm)) close()
          }}
        >
          <ArrowLeft size={16} /> {ui.leave}
        </button>
        <button className="ghost" disabled={!replies || locked} onClick={finish}>
          {ui.finish} <ArrowRight size={16} />
        </button>
      </div>
      <div className="studio">
        <div className="presence">
          <Orb level={power}>{portrait}</Orb>
          <h2>{topicLabel(topic).split(' · ')[0]}</h2>
          <div role="status" className="label">
            <i />
            {coach} · {translate(busy || (mode === 'voice' ? status : ui.textPractice))}
            {liveCall && (
              <span className="tabular-nums">
                · {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}{' '}
                {ui.remaining}
              </span>
            )}
          </div>
          <p>{free ? ui.anything : topicLabel(topic).split(' · ')[1]}</p>
        </div>
        <div className="dialogue">
          <div className="lines" role="log" aria-label={ui.transcript} ref={scroll}>
            {mode === 'voice' && !turns.length && !unavailable && (
              <p className="subtle">
                {waiting ? (
                  <LoaderCircle className="animate-spin" size={20} />
                ) : (
                  <Volume2 size={22} />
                )}
                {status === 'Reconnecting'
                  ? ui.reconnecting
                  : status === 'Connecting'
                    ? ui.connectingMic
                    : ui.first}
              </p>
            )}
            {turns.map((t, i) => (
              <div key={i} className={'turn ' + t.role}>
                <small>
                  {t.role === 'me' ? (
                    ui.you
                  ) : (
                    <>
                      {portrait}
                      {coach} · SayBack
                    </>
                  )}
                </small>
                <p lang="en">{t.text}</p>
                {t.role === 'coach' && (
                  <button className="quiet" onClick={() => replay(t.text)}>
                    <Volume2 size={15} /> {ui.listen}
                  </button>
                )}
              </div>
            ))}
            {busy && (
              <div role="status" className="label">
                <LoaderCircle size={16} className="animate-spin" />
                {translate(busy)}…
              </div>
            )}
            {help && (
              <section className="hint">
                <small>
                  <span className="flex items-center gap-2">
                    <CoachPhoto name={coach} size={28} />
                    {coach} · En español
                  </span>
                </small>
                <p lang="es">{help.translation}</p>
                {depth >= 2 && (
                  <>
                    <small>{ui.starter}</small>
                    <p lang="en">{help.starter}</p>
                  </>
                )}
                {depth === 3 && (
                  <>
                    <small>{ui.example}</small>
                    <p lang="en">{help.example}</p>
                    <button onClick={() => replay(help.example)}>
                      <Volume2 size={16} /> {ui.listen}
                    </button>
                  </>
                )}
              </section>
            )}
          </div>
          {error && <p role="alert">{message(error)}</p>}
          {mode === 'text' && !turns.length && !busy && (
            <button onClick={answer} className="ghost">
              <Keyboard size={15} /> {ui.startText}
            </button>
          )}
          {(mode === 'text' || (question?.role === 'coach' && !unavailable)) && (
            <div className="row">
              {mode === 'text' && (
                <button
                  className="quiet switch-voice"
                  disabled={locked}
                  onClick={() => speak(turns)}
                >
                  <Mic size={17} />
                  {ui.speak}
                </button>
              )}
              {question?.role === 'coach' && (
                <button
                  disabled={locked || depth >= 3 || (mode === 'voice' && (waiting || unavailable))}
                  className="quiet"
                  onClick={stuck}
                >
                  <Lightbulb size={17} />
                  {[ui.stuck, ui.giveStart, ui.showExample, ui.ownWords][depth]}
                </button>
              )}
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
                  <RotateCcw size={15} /> {ui.retry}
                </button>
              )}
            </div>
          )}
          {mode === 'voice' ? (
            <div className="voice-controls">
              {!unavailable && <p className="subtle text-center">{blocked ? ui.audioTip : cue}</p>}
              {blocked && (
                <button className="ghost" onClick={() => voice.current?.play()}>
                  <Volume2 size={18} />
                  {ui.enableSound}
                </button>
              )}
              <div className="voice-actions">
                {unavailable ? (
                  <button className="primary" disabled={locked} onClick={() => speak(turns)}>
                    <Mic size={18} />
                    {ui.retryVoice}
                  </button>
                ) : (
                  <button className="primary" disabled={waiting} onClick={toggleMute}>
                    {waiting ? (
                      <LoaderCircle className="animate-spin" size={18} />
                    ) : muted ? (
                      <Mic size={18} />
                    ) : (
                      <MicOff size={18} />
                    )}
                    {waiting ? translate(status) : muted ? ui.resume : ui.mute}
                  </button>
                )}
                <button className="ghost" disabled={locked} onClick={useText}>
                  <Keyboard size={17} /> {unavailable && !turns.length ? ui.startText : ui.text}
                </button>
              </div>
            </div>
          ) : (
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault()
                answer()
              }}
            >
              <input
                aria-label={ui.response}
                maxLength={600}
                value={text}
                disabled={locked || !turns.length || turns.length >= 59}
                onChange={(e) => write(e.target.value)}
                placeholder={turns.length >= 59 ? ui.finishTip : ui.type}
              />
              <button
                aria-label={ui.send}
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
