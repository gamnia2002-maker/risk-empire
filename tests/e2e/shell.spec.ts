import { expect, test } from '@playwright/test'

test('開局概況', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: '風險事務所' })).toBeVisible()
  await expect(page.getByText('410,500 元')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
