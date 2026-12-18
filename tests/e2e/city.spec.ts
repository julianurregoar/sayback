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
  const explore = page.getByRole('button', { name: 'Explore Toronto', exact: true })
  await expect(explore).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await explore.click()
  const dialog = page.getByRole('dialog', { name: 'Explore Toronto' })
  const select = dialog.getByRole('combobox', { name: 'Choose a place' })
  await expect(select.locator('option')).toHaveCount(10)
  await expect(dialog).toContainText('0 of 10 places')
  if (process.env.SAYBACK_E2E_TARGET === 'production' || process.env.SAYBACK_LIVE_MAP === '1') {
    await click('Toronto Reference Library')
    await expect(select).toHaveValue('job')
    await click('All places')
  }
  await select.selectOption('coffee')
  await expect(dialog).toContainText('Coffee run')
  await click('Check in here')
  await expect(dialog.getByRole('alert')).toContainText('Location is off')
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 43.6525, longitude: -79.38361, accuracy: 10 })
  await click('Check in here')
  await expect(dialog.getByRole('alert')).toContainText('away')
  await context.setGeolocation({ latitude: 43.638834, longitude: -79.3818785, accuracy: 90 })
  await click('Check in here')
  await expect(dialog.getByRole('alert')).toContainText('more accurate')
  await context.setGeolocation({ latitude: 43.638834, longitude: -79.3818785, accuracy: 5 })
  await click('Check in here')
  await expect(dialog).toContainText('Collected in Toronto')
  await expect(dialog).toContainText('1 of 10 places')
  await click('Practice stamps')
  await expect(page.getByRole('dialog')).toContainText('Collected in Toronto · Harbourfront Centre')
  await expect(page.getByRole('dialog')).toContainText('0 of 10 stamps')
  await page.reload()
  await explore.click()
  await expect(dialog).toContainText('1 of 10 places')
  await select.selectOption('coffee')
  page.once('dialog', (notice) => notice.accept())
  await click('Remove visit')
  await expect(dialog).toContainText('0 of 10 places')
  await click('Rehearse first')
  await expect(page.getByRole('button', { name: 'Start speaking' })).toBeVisible()
})
