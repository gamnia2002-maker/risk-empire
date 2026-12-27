import { expect, test, type Page } from '@playwright/test'
import { project } from '../../src/renderer/isometric'

const failures = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  failures.set(page, errors)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./?lang=en')
  await page.locator('.launch').click()
  await page.getByText('Skip', { exact: true }).click()
  await expect(page.locator('canvas')).toBeVisible()
})
test.afterEach(({ page }) => expect(failures.get(page)).toEqual([]))

async function check(page: Page) {
  const issues = await page.evaluate(() => {
    const errors: string[] = []
    const text = [
      document.body.innerText,
      ...Array.from(
        document.querySelectorAll('[aria-label],option'),
        (n) => n.getAttribute('aria-label') ?? n.textContent,
      ),
    ].join(' ')
    if (/\p{Script=Han}|[\u3000-\u303f]/u.test(text)) errors.push(text)
    for (const el of document.querySelectorAll(
      'html,main,.office-tools,.layout-editor,.layout-actions,aside,.content',
    )) {
      if (el.scrollWidth > el.clientWidth) errors.push('overflow ' + el.className)
    }
    if (innerWidth < 768)
      for (const b of document.querySelectorAll('button,select')) {
        const r = b.getBoundingClientRect()
        if (
          b.getClientRects().length &&
          (r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth)
        )
          errors.push(b.outerHTML)
      }
    return errors
  })
  expect(issues).toEqual([])
}

test('department focus, milestones and one-tap location', async ({ page }) => {
  await page.locator('.speed button').first().click()
  const bar = page.getByTestId('dept-focus-bar')
  await expect(bar.locator('button')).toHaveText(['All', 'CE', 'RI', 'Claim', 'Ops'])
  for (const name of ['CE', 'RI', 'Claim', 'Ops', 'All']) {
    await bar.getByRole('button', { name, exact: true }).click()
    await expect(bar.locator('[aria-pressed=true]')).toHaveText(name)
    await check(page)
  }
  const staff = page.getByRole('button', { name: 'Staff & recruitment' })
  await staff.click()
  const name = await page.locator('.member strong').first().innerText()
  await page.getByTestId('locate-employee-btn').first().click()
  await expect(page.locator('aside')).toHaveCount(0)
  const canvas = page.locator('canvas')
  // A tap at the camera centre must open the same employee, even on a paused floor.
  await page.waitForTimeout(650)
  await canvas.click()
  await expect(page.locator('aside.inspect h2')).toContainText(name)
  await expect(page.getByText('Career Milestones')).toBeVisible()
  await expect(page.locator('.milestones')).toContainText('Joined the team')
  await page.locator('aside').evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished))
  })
  await check(page)
  await page.getByText('Approve 1 day of paid leave').click()
  await page.getByTestId('locate-employee-btn').click()
  await expect(page.locator('.toast')).toContainText('Paid leave')
  await expect(page.locator('aside.inspect')).toBeVisible()
})

test('pause, preview, reject inaccessible tiles, move, rotate, sell and restore speed', async ({
  page,
  isMobile,
}) => {
  // 隨機種子可能在第 1 天觸發事件彈窗並遮住操作；彈窗一出現就自動選「稍後處理」關閉，避免測試偶發逾時。
  const defer = page.locator('dialog').getByRole('button', { name: /^(Decide later|稍後處理)$/ })
  await page.addLocatorHandler(defer, async (button) => {
    await button.click()
  })
  await page.locator('.furnish').click()
  await page.getByRole('button', { name: 'Buy', exact: true }).first().click()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  const toggle = page.getByTestId('layout-mode-toggle')
  await toggle.click()
  await expect(page.locator('.speed button').first()).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.speed button').nth(1)).toBeDisabled()
  const item = page.getByTestId('layout-item')
  await item.selectOption({ index: 1 })
  const rotate = page.getByTestId('layout-rotate-btn')
  const confirm = page.getByTestId('layout-confirm-btn')
  await rotate.click()
  await expect(rotate).toContainText('90°')
  await expect(confirm).toBeDisabled()
  await check(page)
  const canvas = page.locator('canvas')
  const rect = (await canvas.boundingBox())!
  const scale = Math.min(rect.width / 1296, rect.height / 784)
  async function tap(x: number, y: number) {
    const p = project({ x, y })
    const position = { x: rect.width / 2 + p.x * scale, y: rect.height / 2 + (p.y - 248) * scale }
    if (isMobile) await canvas.tap({ position })
    else await canvas.click({ position })
  }
  await tap(5, 6)
  await expect(confirm).toBeEnabled()
  await expect(item.locator('option:checked')).toContainText('0,0 · 0°')
  await confirm.click()
  await expect(item.locator('option:checked')).toContainText('5,6 · 90°')
  for (const [x, y, reason] of [
    [6, 12, 'entrance'],
    [2, 3, 'reserved'],
    [2, 2, 'blocks access'],
  ] as const) {
    await tap(x, y)
    await expect(confirm).toBeDisabled()
    await expect(page.locator('.layout-editor .invalid')).toContainText(reason)
    await check(page)
  }
  await toggle.click()
  await expect(page.locator('.speed button').nth(1)).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.speed button').first().click()
  await toggle.click()
  await item.selectOption({ index: 1 })
  await expect(item.locator('option:checked')).toContainText('5,6 · 90°')
  const sell = page.getByTestId('layout-sell-btn')
  await expect(sell).toContainText('NT$16,250')
  await sell.click()
  await check(page)
  await sell.click()
  await expect(item).toHaveCount(0)
  await toggle.click()
  await expect(page.locator('.speed button').first()).toHaveAttribute('aria-pressed', 'true')
  await check(page)
})
