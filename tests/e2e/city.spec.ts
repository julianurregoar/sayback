import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// A disposable account and browser-simulated coordinates. No device GPS is used.
test('city stamps require a nearby check-in and remain separate from practice progress', async ({
  page,
  context,
}) => {
  const click = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' }).click()
  await page.goto('/')
  await click(/^Start practicing/)
  await click('Skip warm-up')
  await page.getByLabel('Email', { exact: true }).fill('city-' + randomUUID() + '@example.org')
  await page.getByLabel('Password', { exact: true }).fill(randomUUID())
  await click('Create account')
  const explore = page.getByRole('link', { name: 'Explore Toronto', exact: true })
  await expect(explore).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await explore.click()
  await expect(page).toHaveURL(/\/explore$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const city = page.getByRole('region', { name: 'Explore Toronto' })
  const select = city.getByRole('combobox', { name: 'Choose a place' })
  const library = page.getByRole('region', { name: 'My Toronto stamps' })
  await expect(library.getByRole('button')).toHaveCount(10)
  await expect(
    page.getByRole('navigation').getByRole('button', { name: '0-day streak' }),
  ).toBeVisible()
  await expect(select.locator('option')).toHaveCount(10)
  await expect(city).toContainText('0 of 10 places')
  if (process.env.SAYBACK_E2E_TARGET === 'production' || process.env.SAYBACK_LIVE_MAP === '1') {
    await click('Toronto Reference Library')
    await expect(select).toHaveValue('job')
    await click('All places')
  }
  await select.selectOption('coffee')
  await expect(city).toContainText('Coffee run')
  await click('Collect nearby')
  await expect(city.getByRole('alert')).toContainText('Location is off')
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 43.71, longitude: -79.38361, accuracy: 10 })
  await click('Collect nearby')
  await expect(city.getByRole('alert')).toContainText('away')
  await context.setGeolocation({ latitude: 43.638834, longitude: -79.3818785, accuracy: 90 })
  await click('Collect nearby')
  await expect(city.getByRole('alert')).toContainText('more accurate')
  await context.setGeolocation({ latitude: 43.638834, longitude: -79.3818785, accuracy: 5 })
  await click('Collect nearby')
  await expect(city).toContainText('Collected in Toronto')
  await expect(city).toContainText('1 of 10 places')
  await expect(select).toHaveValue('coffee')
  await expect(
    page.getByRole('navigation').getByRole('button', { name: '1-day streak' }),
  ).toBeVisible()
  await expect(library).toContainText('1 / 10')
  await click('My Toronto stamps')
  await library.getByRole('button', { name: /First interview/ }).click()
  await expect(select).toHaveValue('job')
  await click('Collect nearby')
  await expect(city.getByRole('alert')).toContainText('away')
  await expect(select).not.toHaveValue('coffee')
  await expect(city).toContainText('1 of 10 places')
  await page.goBack()
  await expect(explore).toContainText('1 of 10 places')
  await expect(
    page.getByRole('navigation').getByRole('button', { name: '1-day streak' }),
  ).toBeVisible()
  await click(/Practice passport/)
  await click(/^Coffee run/)
  await expect(page.getByRole('dialog')).toContainText('Collected in Toronto · Harbourfront Centre')
  await expect(page.getByRole('dialog')).toContainText('0 of 10 stamps')
  await page.getByRole('dialog').getByRole('link', { name: 'Explore Toronto' }).click()
  await expect(select).toHaveValue('coffee')
  await click('Talk to my coach')
  await expect(page.getByRole('heading', { name: 'My city conversation' })).toBeVisible()
  await page.reload()
  await expect(select).toHaveValue('coffee')
  await expect(city).toContainText('1 of 10 places')
  await select.selectOption('coffee')
  page.once('dialog', (notice) => notice.accept())
  await click('Remove visit')
  await expect(city).toContainText('0 of 10 places')
  await expect(
    page.getByRole('navigation').getByRole('button', { name: '1-day streak' }),
  ).toBeVisible()
  await click('Collect nearby')
  await expect(library).toContainText('1 / 10')
  await expect(
    page.getByRole('navigation').getByRole('button', { name: '1-day streak' }),
  ).toBeVisible()
  await select.selectOption('job')
  await click('Rehearse first')
  await expect(page.getByRole('button', { name: 'Start speaking' })).toBeVisible()
})
