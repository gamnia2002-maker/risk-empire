import { expect, test } from '@playwright/test'

test('開局概況', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: '風險帝國' })).toBeVisible()
  await expect(page.getByText('NT$ 410,500')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
