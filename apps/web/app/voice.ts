'use client'

import { request, type Turn } from './client'

type Handlers = {
  onTurn: (turn: Turn) => void
  onState: (state: string) => void
  onLevel: (level: number) => void
  onError: (message: string) => void
}

const connect = `mutation OpenVoice($topic: String!, $sdp: String!, $coach:String) {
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

export async function startVoice(
  topic: string,
  handlers: Handlers,
  signal: AbortSignal,
  coach?: string,
) {
  signal.throwIfAborted()
  if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
    throw Error('Live audio is unavailable in this browser. Try text practice.')
  }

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
  let muted = false
  let timeout: number | undefined
  let rejectStart: (error: Error) => void
  const started = new Promise<void>((resolve, reject) => {
    rejectStart = reject
    channel.onopen = () => {
      if (stopped) return
      channel.send(JSON.stringify({ type: 'response.create' }))
      opened = true
      state('Thinking')
      resolve()
    }
  })

  function state(label: string) {
    if (!stopped) handlers.onState(muted ? 'Paused' : label)
  }
  function stop() {
    if (stopped) return
    stopped = true
    signal.removeEventListener('abort', stop)
    window.removeEventListener('pagehide', stop)
    window.clearTimeout(timeout)
    cancelAnimationFrame(frame)
    microphone?.getTracks().forEach((track) => track.stop())
    channel.close()
    pc.close()
    speaker.pause()
    speaker.srcObject = null
    void context?.close()
    handlers.onLevel(0)
    if (!opened) rejectStart(new DOMException('Voice cancelled', 'AbortError'))
  }
  function fail(message: string) {
    if (stopped) return
    if (!opened) rejectStart(Error(message))
    stop()
    if (opened) handlers.onError(message)
  }
  function mute(value: boolean) {
    muted = value
    microphone?.getAudioTracks().forEach((track) => {
      track.enabled = !value
    })
    state('Listening')
  }
  function deadline(ms: number, message: string) {
    window.clearTimeout(timeout)
    timeout = window.setTimeout(() => fail(message), ms)
  }

  signal.addEventListener('abort', stop, { once: true })
  window.addEventListener('pagehide', stop)
  const disconnected = () => fail('Voice disconnected. You can continue in text.')
  pc.onconnectionstatechange = () => {
    if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) disconnected()
  }
  channel.onclose = channel.onerror = disconnected
  pc.ontrack = ({ track, streams }) => {
    if (stopped) return
    const stream = streams[0] ?? new MediaStream([track])
    speaker.srcObject = stream
    void speaker.play().catch(() => fail('Allow audio playback or switch to text.'))
    if (context) context.createMediaStreamSource(stream).connect(meter!)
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
        fail('I couldn’t transcribe your voice. Please try typing your answer.')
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
        disconnected()
    }
  }

  let meter: AnalyserNode | undefined
  async function negotiate() {
    state('Connecting')
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    })
    if (stopped) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    microphone = stream
    const track = stream.getAudioTracks()[0]
    track.onended = disconnected
    pc.addTrack(track, stream)

    if (window.AudioContext) {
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
    }

    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    if (stopped) return
    const sdp = await request<string>(connect, { topic, sdp: offer.sdp, coach })
    if (!stopped) await pc.setRemoteDescription({ type: 'answer', sdp })
  }

  deadline(35000, 'Voice setup timed out. Check microphone access or try text.')
  void negotiate().catch((error) => {
    if (error.name === 'NotAllowedError') fail('Please allow the microphone or try text.')
    else if (error.name === 'NotFoundError') fail('No microphone found. Try text practice.')
    else if (error.message?.includes('Daily practice limit')) fail(error.message)
    else disconnected()
  })
  await started
  deadline(5 * 60 * 1000, 'Five minutes complete. Wrap up for your feedback or continue in text.')
  return { mute, stop }
}
