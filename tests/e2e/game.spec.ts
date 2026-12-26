import { expect, test, type Page } from '@playwright/test'
import { createInitialState } from '../../src/engine/simulation'
import { triggerEvent } from '../../src/engine/events/eventEngine'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import { SCHEMA_VERSION } from '../../src/engine/types'

async function fits(page: Page) {
  expect(
    await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('aside,.hud,nav,dialog')].every(
        (e) => e.scrollWidth <= e.clientWidth,
      ),
    ),
  ).toBe(true)
}
test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await page.getByLabel('公司名稱').fill('海岳保經')
  await page.getByText('開始經營').click()
  await page.getByText('暫停').click()
  await expect(page.locator('canvas')).toBeVisible()
})
test('營運、團隊與即時存檔', async ({ page }) => {
  await fits(page)
  if (page.viewportSize()!.width < 768) {
    expect(
      await page.locator('nav button,.speed button,.bell').evaluateAll((buttons) =>
        buttons.every((b) => {
          const r = b.getBoundingClientRect()
          return (
            r.height >= 44 &&
            r.width >= 44 &&
            b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
        }),
      ),
    ).toBe(true)
  }
  await page.getByText('人才', { exact: true }).click()
  await fits(page)
  await page.getByText('聘用', { exact: true }).first().click()
  await expect(page.getByText('在職團隊 · 5')).toBeVisible()
  await page.locator('.member').first().click()
  await page.getByLabel('所屬部門').selectOption('RI')
  await page.getByLabel('關閉').click()
  await page.locator('.furnish').click()
  await fits(page)
  await page.getByText('購買', { exact: true }).first().click()
  await expect(page.getByText('已購置 × 1')).toBeVisible()
  await page.getByLabel('關閉').click()
  await expect(page.getByText('已儲存', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '海岳保經' })).toBeVisible()
  await page.getByText('繼續經營').click()
  await expect(page.getByText('5 / 8', { exact: false })).toBeVisible()
  for (const title of ['客戶與保單', '部門與積案', '經營財務', '事件與決策', '系統與存檔']) {
    await page.getByRole('button', { name: title, exact: true }).click()
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await fits(page)
    await page.getByLabel('關閉').click()
  }
})
test('拒絕無效存檔，匯入重大理賠並完成決策', async ({ page }) => {
  await page.getByText('設定', { exact: true }).click()
  const input = page.locator('input[type=file]')
  const file = { name: 'test.json', mimeType: 'application/json' }
  await input.setInputFiles({ ...file, buffer: Buffer.from('{}') })
  await expect(page.getByText(/存檔格式錯誤/)).toBeVisible()
  const s = createInitialState(5)
  const task = enqueue(s, 'Claim', 'majorClaim', 'C001', 0, 0, 60, 1, 'P001')
  task.caseId = task.id
  expect(triggerEvent(s, 'E14')).toBeDefined()
  const json = JSON.stringify({
    ...s,
    schemaVersion: SCHEMA_VERSION,
    gameVersion: '0.1.0',
    saveId: 'test',
    revision: 1,
  })
  page.once('dialog', (d) => d.accept())
  await input.setInputFiles({ ...file, buffer: Buffer.from(json) })
  await expect(page.locator('dialog button')).toHaveCount(3)
  await fits(page)
  await expect(page.getByText('暫停', { exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.locator('dialog button').last().click()
  await expect(page.locator('dialog')).toHaveCount(0)
  await expect(page.getByText('1x')).toHaveAttribute('aria-pressed', 'true')
  await page.getByText('事件', { exact: true }).click()
  await expect(page.getByText(/依現有案件順序處理/)).toBeVisible()
})

test('快速推進、手動儲存與下載', async ({ page }) => {
  await page.getByText('3x').click()
  await expect(
    page
      .locator('dialog')
      .or(page.locator('.date').filter({ hasText: /2 日/ }))
      .first(),
  ).toBeVisible({ timeout: 12000 })
  if (await page.locator('dialog').count()) await page.locator('dialog button').first().click()
  await page.getByText('暫停', { exact: true }).click()
  await page.getByText('設定', { exact: true }).click()
  await page.getByLabel('減少動態效果').check()
  await page.getByText('手動存檔').click()
  await expect(page.getByRole('status').filter({ hasText: '進度已儲存' })).toBeVisible()
  const pending = page.waitForEvent('download')
  await page.getByText(/匯出存檔/).click()
  const file = await pending
  const { readFile } = await import('node:fs/promises')
  const payload = JSON.parse(await readFile(await file.path(), 'utf8'))
  expect(payload.gameDay).toBeGreaterThan(0)
  expect(payload.settings.reducedMotion).toBe(true)
  expect(payload.speed).toBe(0)
})
