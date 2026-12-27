import { balance } from '../../data/balance'
import { createRng, derivedSeed } from '../rng'
import { activity } from '../events/activity'
import { triggerEvent } from '../events/eventEngine'
import { present, releaseEmployee, restoreOwner } from '../tasks/delegation'
import type { Employee, GameState } from '../types'
import { clamp } from './attributes'

export const attendanceDefaults = {
  employmentStatus: 'active', attendanceStatus: 'present', absenceStartDay: null, absenceEndDay: null,
  resignedDay: null, salarySatisfaction: 75, delegationPressure: 0, delegationExperience: 0, lastDelegationDay: null,
} as const

export function startAbsence(s: GameState, e: Employee, status: Exclude<Employee['attendanceStatus'], 'present'>, days: number, timing: 'today' | 'nextShift' = 'today') {
  e.attendanceStatus = status
  e.absenceStartDay = s.gameDay
  e.absenceEndDay = s.gameDay + days + (timing === 'nextShift' ? 1 : 0)
  e.forcedRestDay = null
  if (timing === 'today') activity(s, 'absence', e.id)
  releaseEmployee(s, e)
}

export function beginAttendance(s: GameState) {
  const day = s.gameDay
  const month = balance.time.daysPerMonth
  if (day % month === 1) for (const c of s.clients) c.monthlyDelegationTrustPenalty = 0
  for (const e of s.employees) {
    if (e.absenceEndDay !== null && day >= e.absenceEndDay) {
      e.attendanceStatus = 'present'
      e.absenceStartDay = e.absenceEndDay = null
      for (const c of s.clients) if (c.primaryOwnerId === e.id && c.status !== 'lost') restoreOwner(s, c)
      continue
    }
    if (!present(e)) continue
    const next = createRng(derivedSeed(`attendance:${s.initialSeed}:${e.id}:${day}`)).next
    const hazard = (monthly: number) => 1 - (1 - monthly) ** (1 / month)
    const sick = Math.min(0.2, 0.05 + 0.002 * Math.max(0, e.fatigue - 50))
    if (e.forcedRestDay === day || e.fatigue >= balance.staff.restThreshold) startAbsence(s, e, 'forced_rest', 1)
    else if (next() < hazard(sick)) startAbsence(s, e, 'sick_leave', 1 + Math.floor(next() * 3))
    else if (next() < hazard(0.05)) startAbsence(s, e, 'on_leave', 2 + Math.floor(next() * 4))
  }
}

export function finishAttendance(s: GameState) {
  for (const e of s.employees) {
    if (e.attendanceStatus !== 'present') {
      e.fatigue = clamp(e.fatigue - { on_leave: 12, sick_leave: 8, forced_rest: 20 }[e.attendanceStatus])
      if (s.employees.some(x => x !== e && x.department === e.department && !present(x)))
        activity(s, 'multi_staff_absent_alert', e.department)
    }
    if (e.lastDelegationDay !== s.gameDay) e.delegationPressure = clamp(e.delegationPressure - 3)
    const p = e.delegationPressure
    e.morale = clamp(e.morale - (p >= 85 ? 1 : p >= 70 ? 0.6 : p >= 50 ? 0.3 : 0))
    if (p >= 70 && present(e) && triggerEvent(s, 'firefighter_burnout_complaint', { employee: e }))
      activity(s, 'firefighter_burnout_complaint', e.id)
  }
}
