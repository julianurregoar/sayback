import { test, expect } from '@playwright/test'

test('visitors can reach signup without horizontal scrolling', async ({ page }) => {
  const response = await page.goto('/')
  const headers = response!.headers()
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(headers['permissions-policy']).toContain('microphone=(self)')
  expect(headers['permissions-policy']).toContain('geolocation=(self)')
  expect(headers['referrer-policy']).toBe('strict-origin')
  expect(headers['x-content-type-options']).toBe('nosniff')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start practicing' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Start practicing' }).click()
  await expect(page.getByRole('button', { name: /Meeting people/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Skip warm-up' }).click()
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create account', exact: true })).toBeVisible()
})

test('a visitor can review a mistake and try the question again', async ({ page }) => {
  await page.goto('/')
  const click = (name: string | RegExp) => page.getByRole('button', { name }).click()
  await click('Start practicing')
  await click(/Work and interviews/)
  await click('I work at a bookstore last year.')
  await expect(
    page.getByRole('status').filter({ hasText: 'Try the highlighted reply.' }),
  ).toContainText('Usa el pasado')
  await click('Next question')
  await click(/^Back$/)
  await click('I worked at a bookstore last year.')
  await click('Next question')
  await click('I enjoyed helping people.')
  await click('See my progress')
  await expect(page.getByText(/2 of 2 correct/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})

test('switching languages keeps progress and remembers the preference', async ({ page }) => {
  await page.goto('/')
  const click = (name: string | RegExp) => page.getByRole('button', { name, exact: true }).click()
  await click('Español')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await page.reload()
  await click('Empezar a practicar con Mia')
  await click(/El día a día/)
  await click('I’d like a small coffee, please.')
  await expect(page.getByText('¡Correcto!')).toBeVisible()
  await click('English')
  await click('Next question')
  await click('Español')
  await expect(page.getByText('Respuesta 2 de 2')).toBeVisible()
  await click('That’s all, thank you.')
  await click('Ver mi progreso')
  await click('Guardar mi progreso')
  await expect(page.getByLabel('Correo electrónico', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})

test('standalone installation uses the SayBack manifest and home screen icons', async ({
  page,
  request,
}) => {
  await page.goto('/')
  const url = await page.locator('link[rel=manifest]').getAttribute('href')
  expect(url).toBe('/manifest.webmanifest')
  const manifest = await (await request.get(url!)).json()
  expect(manifest).toMatchObject({
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    name: 'SayBack',
  })
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: '192x192' }),
      expect.objectContaining({ sizes: '512x512', purpose: 'any' }),
      expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
    ]),
  )
  const apple = await page.locator('link[rel=apple-touch-icon]').getAttribute('href')
  expect(apple).toBe('/icons/apple-touch-icon.png')
  for (const icon of [...manifest.icons, { src: apple, sizes: '180x180' }]) {
    const response = await request.get(icon.src)
    expect(response.headers()['content-type']).toContain('image/png')
    const data = await response.body()
    expect(data.readUInt32BE(16) + 'x' + data.readUInt32BE(20)).toBe(icon.sizes)
  }
  const worker = await request.get('/sw.js')
  expect(worker.headers()['content-type']).toContain('javascript')
  await page.getByRole('button', { name: 'Español', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Instalar SayBack' })).toBeVisible()
})

test('coach selection carries into signup and survives a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'How it works' }).click()
  await expect(page.getByRole('dialog')).toContainText('Help in Spanish')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Next coach' }).click()
  await expect(page.getByRole('button', { name: /James/, pressed: true })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('button', { name: /^Oliver/, pressed: false }).click()
  await page.getByRole('button', { name: 'Start practicing with Oliver' }).click()
  await expect(page.getByText('Oliver', { exact: true })).toBeVisible()
  await expect(page.locator('main img')).toHaveAttribute(
    'src',
    /^\/coaches\/oliver\.webp(?:\?dpl=[\w-]+)?$/,
  )
  await page.getByRole('button', { name: 'Skip warm-up' }).click()
  await expect(page.getByRole('heading', { name: 'Practice with Oliver' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Oliver/, pressed: true })).toBeVisible()
})

test('each coach has a playable voice preview that stops on navigation', async ({ page }) => {
  await page.goto('/')
  const audio = page.locator('audio')
  for (const name of ['Mia', 'James', 'Lily', 'Zoe', 'Oliver']) {
    await page.getByRole('button', { name: 'Play ' + name + '’s voice' }).click()
    await expect(audio).toHaveAttribute('src', '/coaches/' + name.toLowerCase() + '.mp3')
    await expect
      .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
      .toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Pause ' + name + '’s voice' }).click()
    await expect(audio).toHaveJSProperty('paused', true)
    await page.getByRole('button', { name: 'Play ' + name + '’s voice' }).click()
    await page.getByRole('button', { name: 'Next coach' }).click()
    await expect(audio).toHaveJSProperty('paused', true)
  }
})

test('fictional progress examples open the matching warm-up', async ({ page }) => {
  await page.goto('/')
  const stories = page.getByRole('region', { name: 'Before & after' })
  await expect(stories).toContainText('I’d like a small coffee, please.')
  await expect(stories.getByRole('button', { pressed: true })).toHaveText('Sofía')
  await stories.getByRole('button', { name: 'Mateo' }).click()
  await expect(stories).not.toContainText('I’d like a small coffee, please.')
  await expect(stories).toContainText('I worked at a bookstore last year.')
  await page.getByRole('button', { name: 'Español' }).click()
  const spanish = page.getByRole('region', { name: 'Antes y después' })
  await expect(spanish.getByRole('button', { pressed: true })).toHaveText('Mateo')
  await spanish.getByRole('button', { name: 'Practica una entrevista' }).click()
  await expect(page.getByRole('heading', { name: 'Where did you work before?' })).toBeVisible()
})

test('the authentication preview follows the selected coach and preserves form input', async ({
  page,
}) => {
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Next coach')
  await click('Sign in')
  const preview = page.getByRole('complementary', { name: 'Coach preview' })
  await expect(preview).toContainText('James')
  await click('Play James’s voice')
  await expect(preview.locator('audio')).toHaveJSProperty('paused', false)
  await click('Create account')
  await expect(preview.locator('audio')).toHaveJSProperty('paused', true)
  const email = page.getByLabel('Email', { exact: true })
  await email.fill('learner@example.org')
  await click('Next coach')
  await expect(page.getByRole('heading', { name: 'Practice with Lily' })).toBeVisible()
  await expect(email).toHaveValue('learner@example.org')
  await click('Español')
  await expect(page.getByRole('heading', { name: 'Practica con Lily' })).toBeVisible()
  await expect(page.getByText('Relajada y amable')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('navigation stays pinned to the viewport and opens sign-in at the top', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation')
  const signIn = nav.getByRole('button', { name: 'Sign in', exact: true })
  await expect(signIn).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await expect.poll(() => nav.evaluate((element) => element.getBoundingClientRect().top)).toBe(0)
  await expect(signIn).toBeInViewport({ ratio: 1 })
  await signIn.click()
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(nav.getByRole('button', { name: 'Create account' })).toBeVisible()
})

test('life goals open the matching warm-up and AI connections are preview only', async ({
  page,
}) => {
  for (const [label, question] of [
    ['Career', 'Where did you work before?'],
    ['Friendships', 'Have you lived here long?'],
    ['Daily life', 'Hi! What can I get you?'],
  ]) {
    await page.goto('/')
    const section = page.getByRole('region', { name: 'Open more doors with English' })
    await section.getByRole('button', { name: label }).click()
    await expect(section.getByRole('button', { pressed: true })).toHaveText(label)
    await expect(section.locator('q')).toHaveText(question)
    await expect
      .poll(() => section.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0)
    await section.getByRole('button', { name: /Practice my|Start a conversation/ }).click()
    await expect(page.getByRole('heading', { name: question })).toBeVisible()
  }
  await page.goto('/')
  const preview = page.getByRole('region', { name: 'SayBack meets you where you are' })
  await expect(preview).toContainText('Coming soon')
  await expect(preview.getByRole('listitem')).toHaveText(['ChatGPT', 'Claude', 'Gemini'])
  await expect(preview.locator('a, button')).toHaveCount(0)
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.getByRole('region', { name: 'SayBack te acompaña donde estés' })).toContainText(
    'Próximamente',
  )
  await expect(page.getByRole('heading', { name: 'El inglés te abre más puertas' })).toBeVisible()
})
