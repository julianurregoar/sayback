import { randomUUID } from 'node:crypto'
import { test, expect } from '@playwright/test'

// One live session with five model calls: opener, one hint bundle, two replies and review.
// Assert learner actions and saved data, never exact model wording.
test('practice with hints, retry a reply, save a review and remove it from history', async ({
  page,
}) => {
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' })
  const first = 'Can I coffee small?'
  const revised = 'Can I have a small coffee, please?'
  await page.goto('/')
  await button(/^Start practicing/).click()
  await page.getByRole('button', { name: 'Skip warm-up' }).click()
  await page.getByLabel('Email', { exact: true }).fill(`practice-${randomUUID()}@example.org`)
  await page.getByLabel('Password', { exact: true }).fill(randomUUID())
  await button('Create account').click()
  await button(/Coffee run/).click()
  await button('Use text').click()
  const log = page.getByRole('log', { name: 'Transcript' })
  const finish = button('Finish & review')
  await expect(finish).toBeDisabled()
  await button('I’m stuck').click()
  await expect(log.getByText('En español')).toBeVisible()
  await expect(log.getByText('One possible answer')).toHaveCount(0)
  await button('Give me a start').click()
  await expect(log.getByText('Start with', { exact: true })).toBeVisible()
  await button('Show an example').click()
  await expect(log.getByText('One possible answer')).toBeVisible()

  const input = page.getByRole('textbox', { name: 'Your response' })
  await input.fill(first)
  await button('Send').click()
  await expect(log.getByText(first, { exact: true })).toBeVisible()
  await button('Retry').click()
  await expect(input).toHaveValue(first)
  await expect(finish).toBeDisabled()
  await input.fill(revised)
  await button('Send').click()
  await expect(log.getByText(revised, { exact: true })).toBeVisible()
  await finish.click()
  const review = page.getByRole('region', { name: 'Conversation review' })
  await expect(review.getByText('What worked')).toBeVisible()
  await expect(review.getByText('Next time')).toBeVisible()

  await page.reload()
  await button('History').click()
  await button(/^Coffee run/).click()
  await review.getByText('Full transcript').click()
  await expect(review.locator('details')).toContainText(revised)
  await expect(review.locator('details')).not.toContainText(first)
  await button('Back').click()
  const remove = button(/^Delete Coffee run/)
  page.once('dialog', (dialog) => dialog.dismiss())
  await remove.click()
  await expect(remove).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await remove.click()
  await expect(button('Choose a situation')).toBeVisible()
  await page.reload()
  await button('History').click()
  await expect(button('Choose a situation')).toBeVisible()
  await button('Sign out').click()
})
