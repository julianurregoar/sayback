import { test, expect } from '@playwright/test'

test('visitors can reach signup without horizontal scrolling', async ({ page }) => {
  await page.goto('/')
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
  await click('Back')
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
  await click('Empezar a practicar')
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
