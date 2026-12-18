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
  const warmup = page.getByRole('button', { name: /^Warm-up/ })
  const progress = page.getByText('2 replies practiced · 2 of 2 correct')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(signOut).toBeVisible()
  const streak = page.getByRole('navigation').getByRole('button', { name: '1-day streak' })
  await streak.click()
  await expect(page.getByText('Done for today. See you tomorrow!')).toBeVisible()
  await page.keyboard.press('Escape')
  const picker = page.getByRole('dialog', { name: 'Choose your English coach' })
  const draft = page.getByLabel('Custom situation')
  await draft.fill('Ask for a library card')
  await click('Change coach')
  await click('Play Oliver’s voice')
  await expect(picker.locator('audio')).toHaveJSProperty('paused', false)
  await page.keyboard.press('Escape')
  await expect(picker).toBeHidden()
  await expect(page.locator('dialog audio')).toHaveCount(0)
  await expect(page.getByText('Mia', { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(draft).toHaveValue('Ask for a library card')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Change coach')
  await click('Next coach')
  await picker.getByRole('button', { name: 'Practice with James' }).click()
  await expect(picker).toBeHidden()
  await expect(page.locator('dialog audio')).toHaveCount(0)
  await expect(page.getByText('James', { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(draft).toHaveValue('Ask for a library card')
  await page.setViewportSize({ width: 1280, height: 800 })
  await warmup.click()
  await expect(progress).toBeVisible()
  await page.reload()
  await warmup.click()
  await expect(progress).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await expect(signOut).toBeInViewport({ ratio: 1 })
  await signOut.click()
  await expect(signIn).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)

  await signIn.click()
  await expect(page.getByRole('complementary', { name: 'Coach preview' })).toContainText('James')
  await page.getByLabel('Email', { exact: true }).fill(email)
  const input = page.getByLabel('Password', { exact: true })
  await input.fill(randomUUID())
  await signIn.click()
  await expect(page.locator('form').getByRole('alert')).toContainText(/invalid login credentials/i)
  await input.fill(password)
  await signIn.click()
  await warmup.click()
  await expect(progress).toBeVisible()
  await expect(page.getByText('James', { exact: true }).filter({ visible: true })).toBeVisible()
  await page.getByText('Review phrases').click()
  await expect(page.getByText('That’s all, thank you.')).toBeVisible()
  await click('Practice out loud')
  await expect(page.getByRole('heading', { name: 'Coffee run' })).toBeVisible()
  await expect(page.getByText('Practice with James')).toBeVisible()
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
  const google = page.getByRole('button', { name: 'Continue with Google', exact: true })
  await expect(google.locator('img')).toHaveJSProperty('naturalWidth', 20)
  await page.getByRole('button', { name: 'Español', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Continuar con Google', exact: true }).locator('img'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'English', exact: true }).click()
  const origin = new URL(page.url()).origin
  const redirect = page.waitForResponse((res) => {
    const url = new URL(res.url())
    return url.pathname === '/auth/v1/authorize' && url.searchParams.get('provider') === 'google'
  })
  await google.click()
  const response = await redirect
  expect(response.status()).toBe(302)
  const request = new URL(response.url())
  expect(request.searchParams.get('redirect_to')).toBe(origin + '/')
  const target = new URL(response.headers().location)
  expect(target.origin).toBe('https://accounts.google.com')
  expect(target.searchParams.get('redirect_uri')).toBe(request.origin + '/auth/v1/callback')
})

test('a returning learner recovers the passport after a rejected session', async ({ page }) => {
  const email = 'session-' + randomUUID() + '@example.org'
  const password = randomUUID()
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' })
  await page.goto('/')
  await button(/^Start practicing/).click()
  await button('Skip warm-up').click()
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await button('Create account').click()
  const passport = button(/^Practice passport/)
  await expect(passport).toBeVisible()
  let refreshes = 0
  let rejected = 0
  let persistent = false
  page.on('request', (req) => {
    if (req.url().includes('/auth/v1/token?grant_type=refresh_token')) refreshes++
  })
  await page.route('**/graphql', async (route) => {
    const query = route.request().postDataJSON().query as string
    if (query.includes('passport') && (persistent || !rejected)) {
      rejected++
      return route.fulfill({ status: 401, json: { message: 'Unauthorized' } })
    }
    return route.continue()
  })
  await page.reload()
  await expect(passport).toBeVisible()
  expect(rejected).toBe(1)
  expect(refreshes).toBe(1)
  persistent = true
  await page.reload()
  await expect(page.getByText('Please sign in again.')).toBeVisible()
  expect(rejected).toBe(3)
  await button('Sign in').click()
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
})
