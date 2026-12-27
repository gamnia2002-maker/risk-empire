import { expect, test, type Page } from '@playwright/test'
import { createInitialState } from '../../src/engine/simulation'
import { triggerEvent } from '../../src/engine/events/eventEngine'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import { SCHEMA_VERSION } from '../../src/engine/types'

import { equipment } from '../../src/data/equipment'
import { recognizeRevenue, settle } from '../../src/engine/economy/receivables'
import { decorSlots, equipmentSlots } from '../../src/renderer/officeGrid'
import { project } from '../../src/renderer/isometric'

const errors = new WeakMap<Page, string[]>()
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([])
})

async function fits(page: Page) {
  await page.locator('aside').evaluateAll(async (sheets) => {
    await Promise.all(sheets.flatMap((sheet) => sheet.getAnimations().map((animation) => animation.finished)))
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (page.viewportSize()!.width < 768) {
    expect(
      await page
        .locator('button:visible,select:visible,input:visible,summary:visible')
        .evaluateAll((nodes) =>
          nodes
            .filter((n) => n.getBoundingClientRect().width < 44 || n.getBoundingClientRect().height < 44)
            .map((n) => n.outerHTML),
        ),
    ).toEqual([])
  }
  expect(
    await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('aside,.hud,nav,dialog')].every(
        (e) => e.scrollWidth <= e.clientWidth,
      ),
    ),
  ).toBe(true)
}
test.beforeEach(async ({ page }) => {
  const messages: string[] = []
  errors.set(page, messages)
  page.on('pageerror', (error) => messages.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') messages.push(message.text())
  })
  await page.goto('./')
  await page.getByLabel('公司名稱').fill('海岳保經')
  await page.getByText('開始經營').click()
  await page.getByText('略過').click()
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
  await expect(page.getByText('1 倍', { exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByText('事件', { exact: true }).click()
  await expect(page.getByText(/依現有案件順序處理/)).toBeVisible()
})

test('快速推進、手動儲存與下載', async ({ page }) => {
  await page.getByText('3 倍', { exact: true }).click()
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

test('切換光影、移動鏡頭與檢視六種設備', async ({ page, isMobile }) => {
  const light = page.locator('.daylight')
  const canvas = page.locator('canvas')
  await expect(light).toHaveText('自動 · 清晨')
  await light.click()
  await expect(light).toHaveText('清晨')
  const box = (await canvas.boundingBox())!
  const cx = box.x + box.width / 2,
    cy = box.y + box.height / 2
  const floor = () => page.screenshot({ clip: { x: cx - 70, y: cy - 70, width: 140, height: 140 } })
  const morning = await floor()
  await light.click()
  await expect(light).toHaveText('午後')
  await light.click()
  await expect(light).toHaveText('夜間')
  await expect.poll(async () => morning.equals(await floor())).toBe(false)
  await light.click()
  await expect(light).toHaveText('自動 · 清晨')
  await page.locator('.furnish').click()
  for (const spec of Object.values(equipment)) {
    const article = page.locator('article').filter({ hasText: spec.name })
    await article.getByRole('button', { name: '購買' }).click()
    await expect(article).toContainText('已購置 × 1')
  }
  await fits(page)
  await page.getByLabel('關閉').click()
  const scale = Math.min(box.width / 1296, box.height / 784) * (isMobile ? 1.65 : 1)
  const reset = page.getByLabel('一鍵置中')
  async function drag(dx: number) {
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx + dx, cy, { steps: 5 })
    await page.mouse.up()
  }
  if (isMobile) await drag(105)
  else {
    await page.mouse.move(cx, cy)
    await page.mouse.wheel(0, -600)
  }
  for (const type of Object.keys(equipmentSlots) as (keyof typeof equipmentSlots)[]) {
    if (isMobile || type === 'ergonomic') await reset.click()
    // The BFS placement defaults move workstation upgrades off reserved desk tiles.
    const point = project(type === 'ergonomic' ? { x: 0, y: 0 } :
      type === 'dualMonitor' ? { x: 1, y: 0 } : equipmentSlots[type])
    const pan = isMobile && Math.abs(point.x) > 360 ? -Math.sign(point.x) * 110 : 0
    if (pan) await drag(pan)
    const x = cx + point.x * scale + pan
    const y = cy + (point.y - 248 - 27) * scale
    if (isMobile) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
    const detail = page.getByLabel('設備詳情', { exact: true })
    await expect(detail).toContainText(equipment[type].name + ' × 1')
    await expect(detail).toContainText(equipment[type].maintenance.toLocaleString('zh-TW'))
    await expect(detail).toContainText('%')
    await fits(page)
    await page.getByLabel('關閉設備詳情').click()
  }
})

test('改派專業小組、組隊並設定續保與臨分策略', async ({ page }) => {
  await page.getByText('人才', { exact: true }).click()
  await page.locator('.member').first().click()
  await page.getByLabel('專業小組').selectOption('marine_logistics')
  await expect(page.locator('.focus')).toContainText('海運物流 · 熟練度 80%')
  await fits(page)
  await page.getByLabel('關閉').click()
  const clients = page.getByRole('button', { name: '客戶與保單' })
  await clients.click()
  const strategy = page.locator('.strategy').filter({ hasText: '續保防禦策略' }).first()
  await strategy.locator('summary').click()
  await strategy.getByLabel('續保防禦策略').selectOption('risk_engineering')
  await strategy.getByLabel('臨分市場協商').selectOption('capacity_push')
  await strategy.getByLabel('業務部').selectOption('S001')
  await expect(strategy.getByText('套用小組')).toBeDisabled()
  await strategy.getByLabel('再保部').selectOption('S002')
  await strategy.getByText('套用小組').click()
  await fits(page)
  await page.getByLabel('關閉').click()
  await clients.click()
  await expect(strategy.locator('summary')).toContainText('專案小組 2 人')
  await strategy.locator('summary').click()
  await expect(strategy.getByLabel('續保防禦策略')).toHaveValue('risk_engineering')
  await expect(strategy.getByLabel('臨分市場協商')).toHaveValue('capacity_push')
  await expect(strategy.getByLabel('業務部')).toHaveValue('S001')
  await expect(strategy.getByLabel('再保部')).toHaveValue('S002')
})

test('逐層擴建、調派同仁、擺放家具與通知間距', async ({ page, isMobile }) => {
  const s = createInitialState(8)
  s.speed = 0
  const policy = s.policies[0]!
  policy.commissionStatus = 'pending'
  policy.premium = 15000000
  recognizeRevenue(s, { kind: 'new', policyId: policy.id, term: policy.term })
  settle(s, s.receivables[0]!.id, 'collection', 0)
  s.employees[0]!.experience = 1050
  await page.getByText('設定', { exact: true }).click()
  page.once('dialog', (d) => d.accept())
  await page.locator('input[type=file]').setInputFiles({
    name: 'career.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        ...s,
        schemaVersion: SCHEMA_VERSION,
        gameVersion: '0.5.0',
        saveId: 'test',
        revision: 1,
      }),
    ),
  })
  await expect(page.getByText('已匯入存檔')).toBeVisible()
  const close = page.getByRole('button', { name: '關閉', exact: true })
  const floor = (n: number) => page.locator('.floors button').nth(n - 1)
  for (const n of [2, 3, 4]) {
    await expect(floor(n)).toHaveAccessibleName(/尚未開放/)
    await floor(n).click()
    await expect(page.getByText('樓層擴建', { exact: true })).toHaveAttribute('aria-pressed', 'true')
    await fits(page)
    await page.getByRole('button', { name: '擴建 ' + n + 'F', exact: true }).click()
    await close.click()
    await expect(floor(n)).toHaveAttribute('aria-pressed', 'true')
  }
  await page.getByText('人才', { exact: true }).click()
  await expect(page.locator('.member').first()).toContainText('助理')
  await page.locator('.member').first().click()
  await expect(page.getByRole('progressbar', { name: '升遷進度' })).toHaveAttribute('max', '100')
  for (const name of ['專員', '資深專員', '經理', '協理', '部門主管']) {
    await page.getByText('升遷', { exact: true }).click()
    await expect(page.locator('.rank')).toHaveText(name)
  }
  await page.getByLabel('所屬部門').selectOption('RI')
  await expect(page.getByText(/師徒帶教/)).toBeVisible()
  await page.getByText('任命部門主管').click()
  await expect(page.getByLabel('現任部門主管')).toBeVisible()
  await page.getByLabel('工作樓層').selectOption('2')
  await fits(page)
  await close.click()
  await expect(floor(2)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /公司等級 Lv.1 創業公司/ }).click()
  await expect(page.locator('.criteria li')).toHaveCount(4)
  for (const name of ['人力', '聲譽', '現金儲備', '部門主管數'])
    await expect(page.locator('.criteria')).toContainText(name)
  await expect(page.locator('.criteria li').filter({ hasText: '部門主管數' })).toContainText('1 / 1')
  await page.getByLabel('年終獎金政策').selectOption('incentive')
  await expect(page.getByText(/按月薪總額的 85%/)).toBeVisible()
  await fits(page)
  await close.click()
  await floor(1).click()
  await floor(2).click()
  await expect(page.getByLabel('2F 專業服務中心', { exact: true }).locator('canvas')).toBeVisible()
  const canvas = page.locator('canvas')
  const box = (await canvas.boundingBox())!
  const scale = Math.min(box.width / 1296, box.height / 784) * (isMobile ? 1.65 : 1)
  const p = project(decorSlots.artWall)
  const x = box.x + box.width / 2 + p.x * scale
  const y = box.y + box.height / 2 + (p.y - 248 - 27) * scale
  const slot = () => page.screenshot({ clip: { x: x - 10, y: y - 10, width: 20, height: 20 } })
  const before = await slot()
  await page.locator('.furnish').click()
  await page.getByText('外觀裝潢家具', { exact: true }).click()
  await expect(page.locator('article')).toHaveCount(6)
  await fits(page)
  await page.locator('article').filter({ hasText: '藝術畫牆' }).getByText('購買').click()
  await close.click()
  const toast = page.getByRole('status').filter({ hasText: '已於 2F 擺放藝術畫牆' })
  await expect(toast).toBeVisible()
  if (isMobile) {
    const hint = page.getByText('點選同仁、部門或設備查看詳情')
    await expect(hint).toBeVisible()
    const [a, b] = await Promise.all([toast.boundingBox(), hint.boundingBox()])
    expect(a!.y + a!.height + 12).toBeLessThanOrEqual(b!.y)
  }
  await expect.poll(async () => before.equals(await slot())).toBe(false)
  if (isMobile) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await expect(page.getByLabel('家具詳情', { exact: true })).toContainText('2F · 藝術畫牆')
  await fits(page)
  await floor(1).click()
  await expect(page.locator('.prop-detail')).toHaveCount(0)
  await page.locator('.furnish').click()
  await page.getByText('外觀裝潢家具', { exact: true }).click()
  await expect(page.locator('article').filter({ hasText: '藝術畫牆' }).getByText('購買')).toBeEnabled()
})
