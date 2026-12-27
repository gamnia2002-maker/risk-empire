import { industries } from '../data/industries'
import { industryFocus, lineFocus, specialties, negotiationLabels, renewalLabels } from '../data/specialties'
import type { Candidate, Department, GameState, Specialty } from './types'
import type { GameCommand } from './commands'
import { check } from './economy/ledger'

export function supports(department: Department, specialty: Specialty) {
  return (specialties[department] as readonly Specialty[]).includes(specialty)
}

export function training(a: Candidate['attributes'], department?: Department) {
  const strengths = { CE: a.sales, RI: a.globalMarket, Claim: a.claims, Operation: a.management }
  const roles = Object.keys(strengths) as Department[]
  const role = department ?? roles.sort((x,y) => strengths[y] - strengths[x])[0]!
  const pool = specialties[role]
  return { specialty: pool[a.expertise % pool.length]!, specialtyProficiency: 0.8 + strengths[role] / 200 }
}

export function validTeam(s: GameState, ids: string[]) {
  if (!Array.isArray(ids)) return false
  const roles = new Set(ids.map(id => s.employees.find(e => e.id === id)?.department))
  return !roles.has(undefined) && roles.size === ids.length && ids.length !== 1
}

type Decision = Extract<GameCommand, { type: 'assignSpecialty' | 'assignTaskForce' | 'setRenewalStrategy' | 'setRiNegotiation' }>
export function brokerageCommand(s: GameState, cmd: Decision) {
  if (cmd.type === 'assignSpecialty') {
    const e = s.employees.find(e => e.id === cmd.employeeId)
    check(e && supports(e.department, cmd.specialty), 'Invalid specialty')
    if (e.specialty !== cmd.specialty) {
      e.specialty = cmd.specialty
      e.specialtyProficiency = 0.8
    }
    return
  }
  const c = s.clients.find(c => c.id === cmd.clientId)
  check(c && c.status !== 'lost', 'Unavailable client')
  if (cmd.type === 'assignTaskForce') {
    check(validTeam(s, cmd.employeeIds), 'Invalid task force')
    c.taskForce = [...cmd.employeeIds]
  } else if (cmd.type === 'setRenewalStrategy') {
    check(c.status === 'active' && Object.hasOwn(renewalLabels, cmd.strategy), 'Invalid renewal')
    c.renewalStrategy = cmd.strategy
  } else {
    check(Object.hasOwn(negotiationLabels, cmd.stance), 'Invalid stance')
    c.riNegotiation = cmd.stance
  }
}

export function synergy(s: GameState, clientId: string, context: 'sales' | 'claim' | 'placement' = 'sales') {
  const c = s.clients.find(c => c.id === clientId)!
  if (!c.taskForce.length) return 0
  const policy = s.policies.find(p => p.clientId === clientId && (p.status === 'active' || p.status === 'proposal'))
  const lines = (policy?.lines ?? industries[c.industry].lines).map(line => lineFocus[line])
  const major = context === 'claim'
  return s.employees.reduce((sum, e) => {
    if (e.attendanceStatus !== 'present' || !c.taskForce.includes(e.id)) return sum
    const match = e.department === 'CE' ? e.specialty === industryFocus[c.industry] :
      e.department === 'Operation' ? (e.specialty === (major ? 'admin_support' : 'policy_audit') ||
        context === 'placement' && e.specialty === 'accounting') :
      e.specialty === 'major_complex' ? major : lines.some(line => line === e.specialty)
    return sum + (match ? e.specialtyProficiency : 0)
  }, 0)
}
