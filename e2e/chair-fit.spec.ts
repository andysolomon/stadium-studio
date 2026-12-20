import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { button, checkDimensions, closeModal, modal, start } from './helpers'

test('Project details reports the Fine chair conflicts without editing the project', async ({ page }) => {
  const errors = await start(page)
  await button(page, 'Preset library').click()
  await page.getByLabel('Search presets').fill('Tottenham')
  await button(page, 'Create Tottenham Hotspur Stadium').click()
  await page.locator('.metrics').click()
  const fit = modal(page).getByRole('region', { name: 'Chair fit' })
  await expect(fit).toContainText('60,633 individual chairs')
  await expect(fit).toContainText('25,136')
  await expect(fit).toContainText('407')
  await checkDimensions(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Download chair conflicts (CSV)').click(),
  ])
  const csv = await readFile(await download.path(), 'utf8')
  expect(csv).toContain('overlap,sw:0:1:0:28,pan,sw:0:1:0:29,pan')
  expect(csv.match(/^overlap,/gm)).toHaveLength(25136)
  expect(csv.match(/^support,/gm)).toHaveLength(407)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(fit).toBeVisible()
  await expect.poll(() => modal(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.setViewportSize({ width: 1440, height: 940 })
  await closeModal(page)
  await expect(button(page, 'Undo')).toBeDisabled()
  await expect(page.locator('.metrics .metric').first()).toHaveText('Seats60,633')
  expect(errors).toEqual([])
})

test('a new bench project never inherits an earlier chair report', async ({ page }) => {
  const errors = await start(page)
  await page.locator('.metrics').click()
  await closeModal(page)
  await button(page, 'Preset library').click()
  await page.getByLabel('Search presets').fill('Ridge High')
  await button(page, 'Create Ridge High').click()
  await page.locator('.metrics').click()
  const fit = modal(page).getByRole('region', { name: 'Chair fit' })
  await expect(fit).toContainText('No individual chairs to check.')
  await expect(fit).toContainText('bench or terrace positions excluded.')
  await expect(fit.getByRole('button')).toHaveCount(0)
  expect(errors).toEqual([])
})
