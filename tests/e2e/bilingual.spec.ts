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
  await expect(page.getByLabel('公司名稱')).toHaveValue('風險帝國')
  await check(page)
  await page.locator('.welcome .language').click()
  await expect(page.getByLabel('Company name')).toHaveValue('Risk Empire')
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
  await page
    .locator('input[type=file]')
    .setInputFiles({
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
