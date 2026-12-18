'use client'

import { request, type Turn } from './client'

type Handlers = {
  onTurn: (turn: Turn) => void
  onState: (state: string) => void
  onReady: () => void
  onLevel: (level: number) => void
  onPlaybackBlocked: (blocked: boolean) => void
  onError: (message: string) => void
}

const connectMutation = `mutation OpenVoice($topic: String!, $sdp: String!, $coach:String) {
  result: connect(topic: $topic, sdp: $sdp,coach:$coach)
}`

// Realtime may finish a coach reply before the preceding microphone
// transcription. Reserve each line in conversation order and fill it by ID.
function transcript(emit: Handlers['onTurn']) {
  const pending = new Map<string, Turn | null>()
  const seen = new Set<string>()
  function reserve(id: string) {
    if (!id || seen.has(id)) return
    seen.add(id)
    pending.set(id, null)
  }
  function fill(id: string, role: Turn['role'], text: string) {
    reserve(id)
    if (!pending.has(id)) return
    pending.set(id, { role, text: text.trim().slice(0, 1000) })
    for (const [key, line] of pending) {
      if (!line) break
      pending.delete(key)
      if (line.text) emit(line)
    }
  }
  return { reserve, fill }
}

const lost = 'Voice connection interrupted. Check your network and try again.'
const complete = 'Five minutes complete. Wrap up for your feedback or continue in text.'

// One practice session can span two peer connections. Keep the timer, mute
// preference and transcript outside the lifetime of a single connection.
export function startVoice(topic: string, handlers: Handlers, history: Turn[], coach: string) {
  let peer: ReturnType<typeof openPeer> | undefined
  let retry: number | undefined
  let deadline: number | undefined
  let muted = false
  let stopped = false
  let retried = false
  const turns = history.slice(-60)
  function leavePage() {
    end(lost)
  }
  function stop() {
    if (stopped) return
    stopped = true
    window.clearTimeout(retry)
    window.clearTimeout(deadline)
    window.removeEventListener('online', connect)
    window.removeEventListener('pagehide', leavePage)
    peer?.stop()
  }
  function end(reason: string) {
    if (stopped) return
    stop()
    handlers.onError(reason)
  }
  function recover(reason: string, temporary = false) {
    if (stopped) return
    peer?.stop()
    peer = undefined
    handlers.onPlaybackBlocked(false)
    if (!temporary || retried) return end(reason)
    retried = true
    handlers.onState('Reconnecting')
    if (navigator.onLine) retry = window.setTimeout(connect, 1200)
    else {
      window.addEventListener('online', connect, { once: true })
      retry = window.setTimeout(() => end(lost), 30000)
    }
  }
  function connect() {
    if (stopped) return
    window.clearTimeout(retry)
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
        return end('Live audio is unavailable in this browser. Try text practice.')
      }
      peer = openPeer(topic, coach, turns, muted, {
        ...handlers,
        onTurn(line) {
          turns.push(line)
          handlers.onTurn(line)
        },
        onOpen() {
          if (deadline === undefined) {
            handlers.onReady()
            deadline = window.setTimeout(() => end(complete), 300000)
          }
        },
        onError: recover,
      })
    } catch {
      end(lost)
    }
  }
  window.addEventListener('pagehide', leavePage)
  connect()
  return {
    stop,
    mute(value: boolean) {
      muted = value
      peer?.mute(value)
    },
    play() {
      peer?.play()
    },
  }
}

function openPeer(
  topic: string,
  coach: string,
  history: Turn[],
  initialMute: boolean,
  handlers: Handlers & {
    onOpen: () => void
    onError: (message: string, temporary?: boolean) => void
  },
) {
  const pc = new RTCPeerConnection()
  const channel = pc.createDataChannel('oai-events')
  const speaker = new Audio()
  speaker.autoplay = true
  const lines = transcript(handlers.onTurn)
  let microphone: MediaStream | undefined
  let context: AudioContext | undefined
  let frame = 0
  let stopped = false
  let opened = false
  let muted = initialMute
  let interrupted = false
  let activity = 'Thinking'
  let grace: number | undefined
  const setup = window.setTimeout(
    () => fail('Voice setup timed out. Check microphone access or try text.'),
    35000,
  )
  function send(type: string, fields: Record<string, unknown> = {}) {
    if (stopped) return
    try {
      channel.send(JSON.stringify({ type, ...fields }))
    } catch {
      disconnected()
    }
  }
  channel.onopen = () => {
    if (stopped) return
    opened = true
    window.clearTimeout(setup)
    handlers.onOpen()
    // Restore completed exchanges without adding duplicate transcript rows.
    for (const turn of history.slice(-12)) {
      const learner = turn.role === 'me'
      send('conversation.item.create', {
        item: {
          type: 'message',
          role: learner ? 'user' : 'assistant',
          content: [{ type: learner ? 'input_text' : 'output_text', text: turn.text }],
        },
      })
    }
    if (history.at(-1)?.role === 'coach') state('Listening')
    else {
      send('response.create')
      state('Thinking')
    }
  }
  function state(label: string) {
    activity = label
    if (!stopped) handlers.onState(interrupted ? 'Reconnecting' : muted ? 'Paused' : label)
  }
  function stop() {
    if (stopped) return
    stopped = true
    window.clearTimeout(setup)
    window.clearTimeout(grace)
    cancelAnimationFrame(frame)
    microphone?.getTracks().forEach((track) => track.stop())
    channel.close()
    pc.close()
    speaker.pause()
    speaker.srcObject = null
    void context?.close()
    handlers.onLevel(0)
  }
  function fail(message: string, temporary = false) {
    if (stopped) return
    stop()
    handlers.onError(message, temporary)
  }
  function mute(value: boolean) {
    muted = value
    microphone?.getAudioTracks().forEach((track) => {
      track.enabled = !value
    })
    state(activity)
  }
  function play() {
    void speaker
      .play()
      .then(() => {
        if (!stopped) handlers.onPlaybackBlocked(false)
      })
      .catch(() => {
        if (!stopped) handlers.onPlaybackBlocked(true)
      })
  }
  const disconnected = () => fail(lost, true)
  pc.onconnectionstatechange = () => {
    if (stopped) return
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') return disconnected()
    if (pc.connectionState === 'disconnected' && !interrupted) {
      // Mobile handoffs often recover without another call or quota charge.
      interrupted = true
      state(activity)
      grace = window.setTimeout(disconnected, 6000)
    } else if (pc.connectionState === 'connected' && interrupted) {
      window.clearTimeout(grace)
      interrupted = false
      state(opened ? activity : 'Connecting')
    }
  }
  channel.onclose = channel.onerror = disconnected
  pc.ontrack = ({ track, streams }) => {
    if (stopped) return
    const stream = streams[0] ?? new MediaStream([track])
    speaker.srcObject = stream
    play()
    track.onended = disconnected
    if (context && meter) context.createMediaStreamSource(stream).connect(meter)
  }

  channel.onmessage = ({ data }) => {
    if (stopped) return
    const event = JSON.parse(data)
    switch (event.type) {
      case 'input_audio_buffer.speech_started':
        state('Listening')
        break
      case 'input_audio_buffer.speech_stopped':
        state('Thinking')
        break
      case 'input_audio_buffer.committed':
        lines.reserve(event.item_id)
        break
      case 'conversation.item.input_audio_transcription.completed':
        lines.fill(event.item_id, 'me', event.transcript)
        break
      case 'conversation.item.input_audio_transcription.failed':
        lines.fill(event.item_id, 'me', '')
        break
      case 'response.output_item.added':
        if (event.item.type === 'message') lines.reserve(event.item.id)
        break
      case 'response.output_audio_transcript.done':
        lines.fill(event.item_id, 'coach', event.transcript)
        break
      case 'response.output_item.done':
        if (event.item.type === 'message') {
          // Also release a reserved slot if the learner interrupted the reply.
          lines.fill(event.item.id, 'coach', event.item.content[0]?.transcript ?? '')
        }
        break
      case 'output_audio_buffer.started':
        state('Speaking')
        break
      case 'output_audio_buffer.stopped':
      case 'output_audio_buffer.cleared':
        state('Listening')
        break
      case 'response.done':
        if (event.response.status === 'failed') disconnected()
        break
      case 'error':
        // A concurrent response can win the race with the opening request.
        if (event.error?.code === 'conversation_already_has_active_response') break
        if (event.error?.type === 'server_error') disconnected()
        else fail('Could not complete this request. Try again or switch to text.')
        break
    }
  }

  let meter: AnalyserNode | undefined
  async function negotiate() {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    })
    if (stopped) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    microphone = stream
    const track = stream.getAudioTracks()[0]
    track.enabled = !muted
    track.onended = disconnected
    pc.addTrack(track, stream)

    if (window.AudioContext) {
      try {
        context = new AudioContext()
        meter = context.createAnalyser()
        meter.fftSize = 512
        context.createMediaStreamSource(stream).connect(meter)
        const samples = new Float32Array(meter.fftSize)
        const update = () => {
          if (!meter || stopped) return
          meter.getFloatTimeDomainData(samples)
          const power = samples.reduce((sum, value) => sum + value * value, 0)
          handlers.onLevel(Math.min(1, Math.sqrt(power / samples.length) * 8))
          frame = requestAnimationFrame(update)
        }
        update()
      } catch {
        // The visual meter is optional. Keep WebRTC audio running.
        meter = undefined
      }
    }

    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    if (stopped) return
    const sdp = await request<string>(connectMutation, { topic, sdp: offer.sdp, coach })
    if (!stopped) await pc.setRemoteDescription({ type: 'answer', sdp })
  }

  void negotiate().catch((error) => {
    if (stopped) return
    if (error.name === 'NotAllowedError') fail('Please allow the microphone or try text.')
    else if (error.name === 'NotFoundError') fail('No microphone found. Try text practice.')
    else if (
      error.message?.includes('Daily practice limit') ||
      error.message === 'Please sign in again.'
    )
      fail(error.message)
    else disconnected()
  })
  return { mute, stop, play }
}
