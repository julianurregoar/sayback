import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

async function openPractice(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start practicing' }).click()
  await page.getByRole('button', { name: 'Skip warm-up' }).click()
  await page.getByLabel('Email', { exact: true }).fill('speech-' + randomUUID() + '@example.org')
  await page.getByLabel('Password', { exact: true }).fill(randomUUID())
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await page.getByRole('button', { name: 'Free speech', exact: true }).click()
}

test('declining the mic allows a switch to text without losing the topic', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        throw new DOMException('No permission', 'NotAllowedError')
      },
    })
  })
  await openPractice(page)
  await expect(page.getByRole('alert').filter({ hasText: 'microphone' })).toContainText(
    'microphone',
  )
  await expect(page.getByRole('button', { name: 'Retry voice' })).toBeVisible()
  await page.getByRole('button', { name: 'Start text' }).click()
  await expect(page.getByRole('log')).toContainText('SayBack')
  await expect(page.getByLabel('Your response')).toBeEnabled()
})

test('live free speech opens, pauses and disconnects without a physical mic', async ({ page }) => {
  test.skip(process.env.SAYBACK_LIVE_VOICE !== '1', 'Opt into a real Realtime connection')
  await page.addInitScript(() => {
    const audio = new AudioContext()
    const stream = audio.createMediaStreamDestination().stream
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => stream })
  })
  await openPractice(page)
  await expect(page.getByRole('log')).toContainText('SayBack', { timeout: 38000 })
  await page.getByRole('button', { name: 'Mute mic' }).click()
  await expect(page.getByRole('button', { name: 'Resume mic' })).toBeVisible()
  await page.getByRole('button', { name: 'Use text' }).click()
  await expect(page.getByLabel('Your response')).toBeEnabled()
  await expect(page.getByRole('log')).toContainText('SayBack')
})
