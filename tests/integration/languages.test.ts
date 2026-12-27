import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { events } from '../../src/data/events'
import { dialogues } from '../../src/data/dialogues'
import { zones } from '../../src/renderer/officeGrid'
import { tr, setLocale } from '../../src/i18n'
import { Decision } from '../../src/ui/Events'
import { Guide } from '../../src/ui/Guide'
import { Executive } from '../../src/ui/Executive'
import { Clients, Finance } from '../../src/ui/Business'
import { Staff, Inspector, Workload } from '../../src/ui/People'
import { createInitialState } from '../../src/engine/simulation'
import type { EventTemplateId, PendingEvent } from '../../src/engine/types'
import { closeYear } from '../../src/engine/economy/review'
import { validateSave } from '../../src/persistence/validation'
import { SCHEMA_VERSION } from '../../src/engine/types'

const cjk = /[一-鿿㐀-䶿]/
test('English office, staff, clients, finance, guide and all event decisions', () => {
  setLocale('en')
  const game = createInitialState(1)
  const clean = (text: string) => expect(text.match(/[一-鿿㐀-䶿]+/g)).toBeNull()
  for (const line of [...Object.values(dialogues), ...zones.map((z) => z.name)]) clean(tr(line))
  for (const component of [Clients, Finance, Staff, Executive])
    clean(renderToStaticMarkup(createElement(component, { game })))
  for (const employee of game.employees) {
    clean(renderToStaticMarkup(createElement(Inspector, { game, employee })))
    clean(renderToStaticMarkup(createElement(Workload, { game, dept: employee.department, detail: true })))
  }
  for (let step = 0; step < 4; step++) clean(renderToStaticMarkup(createElement(Guide, { step })))
  expect(Object.keys(events)).toHaveLength(44)
  for (const templateId of Object.keys(events) as EventTemplateId[]) {
    const event: PendingEvent = {
      templateId,
      major: events[templateId].major,
      caseId: null,
      createdDay: 0,
      dueDay: 3,
      targetEmployeeIds: ['S001'],
      targetClientId: 'C001',
      targetTaskIds: [],
      targetDepartmentIds: [],
      selectedOptionId: null,
      resolvedDay: null,
      resolvedEffects: [],
      eventInstanceId: templateId,
      status: 'pending',
    }
    clean(renderToStaticMarkup(createElement(Decision, { game, event })))
  }
  setLocale('zh-TW')
  expect(tr('理賠')).toMatch(cjk)
})
test('closed reports retain reputation and support older saves without it', () => {
  const game = createInitialState(5)
  game.gameDay = 360
  game.settings.locale = 'en'
  closeYear(game)
  game.company.reputation = 60
  const payload = { ...game, schemaVersion: SCHEMA_VERSION, gameVersion: '1.0', saveId: 'test', revision: 1 }
  expect(validateSave(payload).annualReviews[0]?.reputation).toBe(45)
  delete game.annualReviews[0]!.reputation
  expect(validateSave(payload).annualReviews[0]?.reputation).toBeUndefined()
})

test('English catalog covers every data label, rank and display message', async () => {
  const { ranks, levels, bonusPolicies } = await import('../../src/data/career')
  const { specialtyLabels, renewalLabels, negotiationLabels } = await import('../../src/data/specialties')
  const { floors, decor } = await import('../../src/data/office')
  const zh = await import('../../src/i18n/zh-TW')
  const { en } = await import('../../src/i18n/en')
  const labels = [
    ...[
      zh.titles,
      zh.categories,
      zh.departments,
      zh.attributes,
      zh.lines,
      zh.tasks,
      zh.industryNames,
      zh.errors,
      zh.messages,
      zh.saveLabels,
      specialtyLabels,
      renewalLabels,
      negotiationLabels,
    ].flatMap((source) => Object.values(source)),
    ...[
      ...ranks,
      ...levels,
      ...Object.values(bonusPolicies),
      ...Object.values(floors),
      ...Object.values(decor),
      ...Object.values(zh.traits),
      ...Object.values(zh.equipment),
    ].map((x) => x.name),
  ]
  expect(labels.filter((label) => !Object.hasOwn(en, label))).toEqual([])
  expect(Object.values(en).join('')).not.toMatch(cjk)
})
