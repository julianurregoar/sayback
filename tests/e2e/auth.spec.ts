import { randomUUID } from 'node:crypto'
import { test, expect } from '@playwright/test'

test('new learner can register, sign out and return with their password', async ({ page }) => {
  const email = `signup-${randomUUID()}@example.org`
  const password = randomUUID()
  const signOut = page.getByRole('button', { name: 'Sign out' })
  const signIn = page.getByRole('button', { name: 'Sign in', exact: true })

  await page.goto('/')
  await page.getByRole('button', { name: 'Start practicing' }).click()
  const click = (name: string | RegExp) => page.getByRole('button', { name }).click()
  await expect(page.getByLabel('Email', { exact: true })).toHaveCount(0)
  await click(/Everyday errands/)
  await click('En español')
  await expect(page.getByText('¿Qué te sirvo?')).toBeVisible()
  await click('I’d like a small coffee, please.')
  await click('Next question')
  await click('That’s all, thank you.')
  await click('See my progress')
  await expect(page.getByText('2 of 2 correct · 1 translation used')).toBeVisible()
  await click('Save my progress')
  await expect(page.getByRole('heading', { name: 'Save your progress.' })).toBeVisible()
  await page.reload()
  const progress = page.getByText('2 replies practiced · 2 of 2 correct')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(signOut).toBeVisible()
  await expect(progress).toBeVisible()
  await page.reload()
  await expect(progress).toBeVisible()
  await signOut.click()
  await expect(signIn).toBeVisible()

  await signIn.click()
  await page.getByLabel('Email', { exact: true }).fill(email)
  const input = page.getByLabel('Password', { exact: true })
  await input.fill(randomUUID())
  await signIn.click()
  await expect(page.locator('form').getByRole('alert')).toContainText(/invalid login credentials/i)
  await input.fill(password)
  await signIn.click()
  await expect(progress).toBeVisible()
  await page.getByText('Review phrases').click()
  await expect(page.getByText('That’s all, thank you.')).toBeVisible()
  await click('Practice out loud')
  await expect(page.getByRole('heading', { name: 'Coffee run' })).toBeVisible()
  await click('All situations')
  await expect(page.getByRole('button', { name: 'History' })).toBeVisible()
  await signOut.click()
  await expect(signIn).toBeVisible()
})

test('Google login starts at Supabase and redirects to the Google consent screen', async ({
  page,
}) => {
  // Stop before the Google account picker. No browser credentials or OAuth consent needed.
  await page.route('https://accounts.google.com/**', (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  const origin = new URL(page.url()).origin
  const redirect = page.waitForResponse((res) => {
    const url = new URL(res.url())
    return url.pathname === '/auth/v1/authorize' && url.searchParams.get('provider') === 'google'
  })
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  const response = await redirect
  expect(response.status()).toBe(302)
  const request = new URL(response.url())
  expect(request.searchParams.get('redirect_to')).toBe(origin + '/')
  const target = new URL(response.headers().location)
  expect(target.origin).toBe('https://accounts.google.com')
  expect(target.searchParams.get('redirect_uri')).toBe(request.origin + '/auth/v1/callback')
})
