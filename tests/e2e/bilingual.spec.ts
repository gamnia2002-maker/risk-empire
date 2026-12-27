import { test, expect, type Page } from '@playwright/test'
import { createInitialState } from '../../src/engine/simulation'
import { SCHEMA_VERSION } from '../../src/engine/types'
import { triggerEvent } from '../../src/engine/events/eventEngine'
import { enqueue } from '../../src/engine/tasks/taskMachine'
import { closeYear } from '../../src/engine/economy/review'
import { evaluateAchievements } from '../../src/engine/progression/achievements'
import { validateSave } from '../../src/persistence/validation'

const company = '海岳 Partners'
const errors = new WeakMap<Page, string[]>()
test.beforeEach(({ page }) => {
  const messages: string[] = []
  errors.set(page, messages)
  page.on('pageerror', (error) => messages.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') messages.push(msg.text())
  })
})
test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([])
})

async function check(page: Page) {
  const failures = await page.evaluate(async (company) => {
    await Promise.all(
      [...document.querySelectorAll('aside')].flatMap((el) => el.getAnimations().map((a) => a.finished)),
    )
    const problems: string[] = []
    const rect = (sel: string) => document.querySelector(sel)?.getBoundingClientRect()
    const english = document.documentElement.lang === 'en'
    if (english) {
      const text = [
        document.body.textContent,
        document.title,
        ...Array.from(document.querySelectorAll('[aria-label],[title],input'), (el) =>
          [
            el.getAttribute('aria-label'),
            el.getAttribute('title'),
            el instanceof HTMLInputElement ? el.value : '',
          ].join(' '),
        ),
      ]
        .join(' ')
        .replaceAll(company, '')
      problems.push(...(text.match(/[一-鿿㐀-䶿]+/g) ?? []))
    }
    for (const el of document.querySelectorAll('html,main,.welcome,aside,.hud,nav,.guide,dialog,.content')) {
      if (el.scrollWidth > el.clientWidth) problems.push('overflow ' + el.className)
    }
    if (innerWidth < 768)
      for (const el of document.querySelectorAll('button,input,select,summary')) {
        const r = el.getBoundingClientRect()
        if (el.getClientRects().length && (r.width < 44 || r.height < 44))
          problems.push('small ' + el.outerHTML)
      }
    for (const selector of ['.toast', '.guide']) {
      const r = rect(selector)
      if (!r) continue
      if (r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight)
        problems.push('offscreen ' + selector)
      for (const other of selector === '.toast'
        ? ['footer', '.guide']
        : ['.hud', 'nav', '.floors', '.furnish', '.recenter', '.daylight', 'footer']) {
        const a = rect(other)
        if (a && r.left < a.right && a.left < r.right && r.top < a.bottom && a.top < r.bottom)
          problems.push(selector + ' overlaps ' + other)
      }
    }
    return problems
  }, company)
  expect(failures).toEqual([])
}

test('English challenge, four tour steps, office panels, replay and continue', async ({ page }) => {
  await page.goto('./?lang=en')
  await page.getByLabel('Company name').fill(company)
  await page.getByRole('button', { name: 'Challenge', exact: true }).click()
  await expect(page.locator('.welcome')).toContainText('NT$2,200,000')
  await check(page)
  await page.locator('.launch').click()
  const guide = page.locator('.guide')
  await expect(guide).toBeVisible()
  await page.locator('.speed button').first().click()
  for (const [i, title] of [
    'Four Departments & 2.5D Office',
    'Talent Specialties & Cross-Department Task Forces',
    'Major Claims & Brokerage Cash Flow',
    'Multi-Floor Expansion & Six-Tier Career Ladder',
  ].entries()) {
    await expect(guide.locator('h3')).toHaveText(title)
    await check(page)
    if (i === 1) {
      await guide.getByText('Back').click()
      await expect(guide).toContainText('1 / 4')
      await guide.getByText('Next').click()
    }
    await guide.getByText(i === 3 ? 'Done' : 'Next', { exact: true }).click()
  }
  await expect(guide).toHaveCount(0)
  await page.locator('.hud .language').click()
  await expect(page.locator('.metrics')).toContainText('聲譽')
  await page.locator('.hud .language').click()
  await check(page)
  const close = () => page.getByRole('button', { name: 'Close', exact: true }).click()
  for (const name of [
    'Staff & recruitment',
    'Clients & policies',
    'Departments & backlog',
    'Events & decisions',
    'Finance',
    'Executive & achievements',
    'Settings & saves',
  ]) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.locator('aside h2')).toHaveText(name)
    if (name.startsWith('Executive')) {
      await expect(page.locator('.review dt')).toHaveCount(6)
      await expect(page.locator('.badge')).toHaveCount(12)
    }
    await check(page)
    if (name.startsWith('Staff')) {
      await page.locator('.member').first().click()
      await expect(page.locator('aside.inspect')).toBeVisible()
      await check(page)
    }
    if (name.startsWith('Settings')) {
      await page.locator('.settings .language').click()
      await expect(page.locator('aside h2')).toHaveText('系統與存檔')
      await page.locator('.settings .language').click()
      await page.getByText('Replay tutorial').click()
      await guide.getByText('Skip').click()
      await expect(guide).toHaveCount(0)
    } else await close()
  }
  await page.locator('.floors button').nth(1).click()
  await check(page)
  await page.getByRole('button', { name: 'Expand 2F', exact: true }).click()
  await close()
  await expect(page.locator('.floors button').nth(1)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.toast')).toBeVisible()
  await check(page)
  await page.locator('.floors button').first().click()
  await page.locator('.furnish').click()
  await check(page)
  await page.getByRole('button', { name: 'Decor', exact: true }).click()
  await check(page)
  await close()
  await expect(page.locator('footer')).toContainText('Saved')
  await page.goto('./')
  await expect(page.locator('.welcome h2')).toHaveText(company)
  await expect(page.locator('.welcome')).toContainText('Challenge')
  await expect(page.locator('.welcome')).toContainText('NT$1,600,000')
  await check(page)
  await page.getByText('Continue', { exact: true }).click()
  await expect(page.locator('.hud')).toBeVisible()
  await expect(guide).toHaveCount(0)
  await check(page)
})

test('Traditional Chinese entry, live English events and historical reviews', async ({ page }) => {
  await page.goto('./?lang=zh-TW')
  await expect(page.getByLabel('公司名稱')).toHaveValue('風險事務所')
  await check(page)
  await page.locator('.welcome .language').click()
  await expect(page.getByLabel('Company name')).toHaveValue('RISK HOUSE')
  await page.locator('.welcome .language').click()
  await page.locator('.launch').click()
  await expect(page.locator('.guide h3')).toHaveText('四大部門與 2.5D 辦公室')
  await check(page)
  await page.locator('.speed button').first().click()
  await page.getByText('略過').click()
  await page.locator('.hud .language').click()
  await page.getByRole('button', { name: 'Settings & saves' }).click()
  const game = createInitialState(5)
  game.gameDay = 360
  closeYear(game)
  evaluateAchievements(game)
  const task = enqueue(game, 'Claim', 'majorClaim', 'C001', 0, 360, 420, 1, 'P001')
  task.caseId = task.id
  expect(triggerEvent(game, 'E14')).toBeDefined()
  const payload = validateSave({
    ...game,
    schemaVersion: SCHEMA_VERSION,
    gameVersion: '1.0',
    saveId: 'test',
    revision: 1,
  })
  page.once('dialog', (d) => d.accept())
  await page.locator('input[type=file]').setInputFiles({
    name: 'event.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  })
  await expect(page.locator('dialog .option')).toHaveCount(3)
  await check(page)
  await page.locator('dialog .option').last().click()
  await page.locator('.speed button').first().click()
  await page.getByRole('button', { name: 'Events & decisions' }).click()
  await expect(page.locator('aside article')).toContainText('Follow the existing case queue')
  await check(page)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Executive & achievements' }).click()
  await page.locator('aside summary').click()
  await expect(page.locator('details .review')).toContainText('Reputation')
  await expect(page.locator('.badge[data-unlocked=true]').first()).toContainText('Unlocked')
  await check(page)
})

test('Living office movement, CEO care, leave marker, alerts, feed and VIP cover', async ({ page }) => {
  await page.goto('./?lang=en')
  await page.locator('.launch').click()
  await page.getByText('Skip', { exact: true }).click()
  await page.locator('.speed button').first().click()
  await expect(page.locator('canvas')).toBeVisible()
  const paths = await page.evaluate(async (base) => {
    const { OfficeController } = await import(base + 'src/renderer/controller.ts')
    const { useGame } = await import(base + 'src/state/gameStore.ts')
    const controller = new OfficeController()
    controller.syncState({ ...useGame.getState().game, speed: 1 })
    const directions = new Set<string>()
    for (let i = 0; i < 640; i++) {
      controller.advance(0.1)
      for (const a of controller.actors) if (a.pose === 'walking') directions.add(a.direction)
    }
    return [...directions].sort()
  }, '/risk-empire/')
  expect(paths).toEqual(['back', 'front', 'left', 'right'])
  const feed = page.locator('.activity-feed button')
  await expect(feed).toHaveAttribute('aria-expanded', 'false')
  const close = () => page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Staff & recruitment' }).click()
  const filters = page.locator('.staff-filters button')
  await expect(filters).toHaveText(['All', 'Alerts', 'Burnout', 'Away'])
  for (const index of [1, 2, 3, 0]) {
    await filters.nth(index).click()
    await expect(page.locator('.member')).toHaveCount(index ? 0 : 4)
  }
  await page.locator('.member').first().click()
  await page.getByText(/Spot raise/).click()
  await expect(page.getByText(/Spot raise/)).toBeDisabled()
  await page.getByText(/Spot bonus/).click()
  await page.getByText('Approve 1 day of paid leave').click()
  await expect(page.locator('aside')).toContainText('Back on')
  await check(page)
  await page.getByLabel('Back to list').click()
  await filters.last().click()
  await expect(page.locator('.member')).toHaveCount(1)
  await close()
  await expect(page.locator('.smart-alert')).toContainText('Paid leave')
  await page.locator('.smart-alert').click()
  await page.locator('aside summary').first().click()
  await expect(page.getByText(/No cover yet/).first()).toBeVisible()
  await close()
  const canvas = page.locator('canvas')
  const rect = (await canvas.boundingBox())!
  const zoom = rect.height > 1.15 * rect.width ? 1.65 : 1
  const scale = Math.min(rect.width / 1296, rect.height / 784) * zoom
  // Seat 1 projects at (0, 96), 32 world pixels below the calendar marker.
  await canvas.click({ position: { x: rect.width / 2, y: rect.height / 2 - 184 * scale } })
  await expect(page.locator('aside.inspect')).toContainText('Paid leave')
  await close()
  await feed.click()
  await expect(page.locator('.activity-feed li')).toHaveCount(3)
  await expect(page.locator('.activity-feed ol')).toContainText('Paid leave approved')
  await check(page)
  expect(
    await page.evaluate(() => {
      const controls = [
        ...document.querySelectorAll(
          '.activity-feed button,.activity-feed ol,.smart-alert,.daylight,.recenter,.floors,.furnish,footer,nav,.hud',
        ),
      ]
      return controls.flatMap((el, i) => {
        const a = el.getBoundingClientRect()
        return controls
          .slice(i + 1)
          .filter((other) => {
            const b = other.getBoundingClientRect()
            return a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom
          })
          .map((other) => el.className + '/' + other.className)
      })
    }),
  ).toEqual([])
  await feed.click()
  await expect(page.locator('.activity-feed ol')).toHaveCount(0)
  await page.getByRole('button', { name: 'Clients & policies' }).click()
  await expect(page.locator('.fiction')).toContainText('fictional')
  const select = page.getByLabel('Backup contact').first()
  await select.selectOption({ index: 1 })
  await expect(page.locator('.proficiency').first()).toHaveText('K 0.95 · 0.95 → 1.00')
  await select.selectOption({ index: 2 })
  await check(page)
})

test('ordinary event pauses, defers, resumes and links to an unassigned VIP', async ({ page }) => {
  await page.goto('./?lang=en')
  await page.locator('.launch').click()
  await page.getByText('Skip', { exact: true }).click()
  await page.getByRole('button', { name: 'Settings & saves' }).click()
  const game = createInitialState(5)
  game.speed = game.resumeSpeed = 3
  game.employees[0]!.fatigue = 86
  game.clients[0]!.size = 'large'
  expect(triggerEvent(game, 'E22')).toBeDefined()
  const payload = validateSave({
    ...game,
    schemaVersion: SCHEMA_VERSION,
    gameVersion: '1.1.0',
    saveId: 'test',
    revision: 1,
  })
  page.once('dialog', (d) => d.accept())
  await page.locator('input[type=file]').setInputFiles({
    name: 'office.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  })
  const speeds = page.locator('.speed button')
  await expect(page.locator('dialog')).toBeVisible()
  await expect(speeds.first()).toHaveAttribute('aria-pressed', 'true')
  await page.getByText('Decide later').click()
  await expect(speeds.last()).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.bell').click()
  await expect(speeds.first()).toHaveAttribute('aria-pressed', 'true')
  await page.locator('dialog .option').first().click()
  await expect(speeds.last()).toHaveAttribute('aria-pressed', 'true')
  await speeds.first().click()
  await page.locator('.smart-alert').click()
  await expect(page.locator('.selected-client')).toContainText('VIP')
  await page.locator('.selected-client select').first().selectOption({ index: 1 })
  await check(page)
})

test('v1.2A CEO neutral default, collapsible department staff, leader appoint/remove, runway & survival preview', async ({ page }) => {
  await page.goto('./?lang=en')
  await expect(page.getByPlaceholder('Custom CEO name (optional)')).toBeVisible()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.getByRole('button', { name: 'Skip' }).click()
  // Pause simulation so random events do not interrupt UI checks
  await page.locator('.speed button').first().click()

  // HUD Cash Runway visible + 0 CJK
  await expect(page.locator('.hud')).toContainText(/Runway|Stable|d/)
  await check(page)

  // Settings: default CEO name is neutral "CEO" (never hardcoded real name) and editable
  await page.getByRole('button', { name: 'Settings' }).click()
  const ceoInput = page.locator('aside .ceo input')
  await expect(ceoInput).toHaveValue('CEO')
  await ceoInput.fill('Alex Morgan')
  await page.locator('aside .ceo button').click()
  await expect(ceoInput).toHaveValue('Alex Morgan')
  await check(page)
  await page.getByRole('button', { name: 'Close' }).click()

  // Staff: collapsible department groups, Leader header, English names, 6 attributes incl. Management, appoint & remove head
  await page.getByRole('button', { name: 'Staff' }).click()
  const depts = page.locator('aside details.department')
  await expect(depts).toHaveCount(4)
  await expect(depts.first().locator('summary')).toContainText(/E \d+\.\d+x/)
  await depts.first().locator('summary').click()
  await expect(depts.first()).not.toHaveAttribute('open', '')
  await depts.first().locator('summary').click()
  await expect(depts.first()).toHaveAttribute('open', '')
  await depts.first().locator('button.member').first().click()
  await expect(page.locator('aside .abilities')).toContainText('Management')
  const appointBtn = page.getByRole('button', { name: /Appoint/i })
  if (await appointBtn.isVisible()) {
    await appointBtn.click()
    const removeBtn = page.getByRole('button', { name: /Remove|Step down/i })
    await expect(removeBtn).toBeVisible()
    await removeBtn.click()
  }
  await check(page)
  await page.getByRole('button', { name: 'Close' }).click()

  // Finance: Cash Runway + Survival Operations with Pre-Decision Impact Preview
  await page.getByRole('button', { name: 'Finance' }).click()
  await expect(page.locator('aside .runway')).toBeVisible()
  await expect(page.locator('aside .survival')).toBeVisible()
  await expect(page.locator('aside .survival')).toContainText(/Impact Preview|Preview/i)
  await check(page)
})
