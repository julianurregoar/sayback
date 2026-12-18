import { test, expect, type Page } from '@playwright/test'

// Exercise the actual practice UI and session lifecycle without consuming calls.
async function practice(page: Page, coach = 'Mia') {
  await page.route('**/auth/v1/**', (route) =>
    route.fulfill({
      json: {
        user: { id: 'test-learner', user_metadata: { coach } },
        access_token: 'local-test',
        refresh_token: 'test',
        expires_in: 3600,
        token_type: 'bearer',
      },
    }),
  )
  let calls = 0
  await page.route('**/graphql', (route) => {
    const query = route.request().postDataJSON().query
    const voice = query.includes('OpenVoice')
    if (voice) calls++
    return route.fulfill({
      json: {
        data: {
          result: voice
            ? 'v=0'
            : query.includes('answer(')
              ? 'What would you like to discuss?'
              : null,
        },
      },
    })
  })
  await page.addInitScript(() => {
    const audio = new AudioContext()
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => audio.createMediaStreamDestination().stream,
    })
    class Peer {
      connectionState = 'connected'
      onconnectionstatechange?: () => void
      channel = {
        onopen: () => {},
        onmessage: (_event: { data: string }) => {
          void _event
        },
        close: () => {},
        send: (raw: string) => {
          if (JSON.parse(raw).type === 'conversation.item.create') {
            Object.assign(window, { restored: JSON.parse(raw).item.content[0].text })
          }
          if (JSON.parse(raw).type === 'response.create')
            this.emit({
              type: 'response.output_audio_transcript.done',
              item_id: 'first',
              transcript: 'How was your day?',
            })
        },
      }
      constructor() {
        window.addEventListener('simulate', (e) => {
          const value = (e as CustomEvent).detail
          if (typeof value === 'string') {
            this.connectionState = value
            this.onconnectionstatechange?.()
          } else this.emit(value)
        })
      }
      emit(data: unknown) {
        this.channel.onmessage({ data: JSON.stringify(data) })
      }
      createDataChannel() {
        return this.channel
      }
      addTrack(track: MediaStreamTrack) {
        Object.assign(window, { currentMic: track })
      }
      createOffer() {
        return { sdp: 'v=0' }
      }
      setLocalDescription() {}
      setRemoteDescription() {
        this.channel.onopen()
      }
      close() {}
    }
    Object.defineProperty(window, 'RTCPeerConnection', { value: Peer })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start practicing' }).click()
  await page.getByRole('button', { name: 'Skip warm-up' }).click()
  await page.getByLabel('Email', { exact: true }).fill('mobile@example.org')
  await page.getByLabel('Password', { exact: true }).fill('test-password')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await page.getByRole('button', { name: 'Free speech', exact: true }).click()
  await expect(page.getByRole('log')).toContainText('How was your day?')
  return () => calls
}
function simulate(page: Page, detail: unknown) {
  return page.evaluate(
    (value) => window.dispatchEvent(new CustomEvent('simulate', { detail: value })),
    detail,
  )
}

test('a brief interruption keeps the same call, and a failed connection recovers once', async ({
  page,
}) => {
  const calls = await practice(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(button('Mute mic')).toBeInViewport()
  await button('Mute mic').click()
  await simulate(page, 'disconnected')
  await expect(button('Reconnecting')).toBeVisible()
  await simulate(page, 'connected')
  await expect(button('Resume mic')).toBeEnabled()
  expect(calls()).toBe(1)
  await simulate(page, 'failed')
  await expect(button('Reconnecting')).toBeVisible()
  await expect(button('Resume mic')).toBeEnabled()
  expect(calls()).toBe(2)
  expect(await page.evaluate(() => (window as Window & { restored: string }).restored)).toBe(
    'How was your day?',
  )
  expect(
    await page.evaluate(
      () => (window as Window & { currentMic: MediaStreamTrack }).currentMic.enabled,
    ),
  ).toBe(false)
  await expect(page.getByText('How was your day?')).toHaveCount(1)
  await simulate(page, 'failed')
  await expect(button('Retry voice')).toBeInViewport()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await button('Use text').click()
  await expect(page.getByLabel('Your response')).toBeEnabled()
  await button('Start speaking').click()
  await expect(button('Mute mic')).toBeEnabled()
  expect(calls()).toBe(3)
  await expect(page.getByText('How was your day?')).toHaveCount(1)
})

test('a failed transcription does not block later turns or end voice', async ({ page }) => {
  const calls = await practice(page)
  await simulate(page, { type: 'input_audio_buffer.committed', item_id: 'user' })
  await simulate(page, {
    type: 'response.output_audio_transcript.done',
    item_id: 'next',
    transcript: 'Say that again?',
  })
  await simulate(page, {
    type: 'conversation.item.input_audio_transcription.failed',
    item_id: 'user',
  })
  await expect(page.getByRole('log')).toContainText('Say that again?')
  await expect(page.getByRole('button', { name: 'Mute mic' })).toBeEnabled()
  expect(calls()).toBe(1)
})

test('switching to text cancels pending voice recovery', async ({ page }) => {
  const calls = await practice(page)
  await page.clock.install()
  await simulate(page, 'failed')
  await page.getByRole('button', { name: 'Use text' }).click()
  await page.clock.fastForward(7000)
  expect(calls()).toBe(1)
  await expect(page.getByLabel('Your response')).toBeEnabled()
})

test('the automatic retry waits for connectivity and keeps the original call deadline', async ({
  page,
}) => {
  await page.clock.install()
  const calls = await practice(page)
  await page.clock.fastForward(240000)
  await page.context().setOffline(true)
  await simulate(page, 'disconnected')
  await page.clock.fastForward(7500)
  await expect(page.getByRole('button', { name: 'Reconnecting' })).toBeVisible()
  expect(calls()).toBe(1)
  await page.context().setOffline(false)
  await expect(page.getByRole('button', { name: 'Mute mic' })).toBeEnabled()
  expect(calls()).toBe(2)
  await page.clock.fastForward(53000)
  await expect(page.getByRole('alert').filter({ hasText: 'Five minutes complete' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retry voice' })).toBeEnabled()
})

test('a small Spanish screen keeps voice controls visible after a drop', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await practice(page)
  await page.getByRole('button', { name: 'Español' }).click()
  await simulate(page, 'failed')
  await expect(page.getByRole('button', { name: 'Reconectando' })).toBeVisible()
  await page.getByRole('button', { name: 'Silenciar micrófono' }).waitFor()
  await simulate(page, 'failed')
  await expect(page.getByRole('button', { name: 'Reintentar por voz' })).toBeInViewport({
    ratio: 1,
  })
  await expect(page.getByRole('button', { name: 'Usar texto' })).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('the selected coach is visible in the practice header and replies across modes', async ({
  page,
}) => {
  await practice(page, 'Oliver')
  for (const area of ['.presence', '.turn.coach']) {
    const photo = page.locator(area + ' img')
    await expect(photo).toHaveAttribute('src', /^\/coaches\/oliver\.webp(?:\?dpl=[\w-]+)?$/)
    await expect(photo).toBeVisible()
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0)
  }
  await page.getByRole('button', { name: 'Use text' }).click()
  await expect(page.getByRole('log').locator('img')).toHaveAttribute(
    'src',
    /^\/coaches\/oliver\.webp(?:\?dpl=[\w-]+)?$/,
  )
})
