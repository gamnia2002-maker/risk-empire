import { balance } from '../../data/balance'
import { taskTransitions, type GameState, type Task, type Department, type DepartmentTasks, type Priority } from '../types'
import { roundWU } from '../employees/attributes'
import { check } from '../economy/ledger'

type Transition = { status: 'queued' | 'inProgress' } |
  Pick<Extract<Task, { status: 'waiting' }>, 'status' | 'reason' | 'reviewDay'> |
  { status: 'completed' | 'cancelled'; closedDay: number }

export function transition(task: Task, next: Transition) {
  check((taskTransitions[task.status] as readonly string[]).includes(next.status), 'Invalid task transition')
  if (next.status === 'completed') check(task.completedWU === task.requiredWU, 'Incomplete task')
  if (task.status === 'waiting') {
    Reflect.deleteProperty(task, 'reason')
    Reflect.deleteProperty(task, 'reviewDay')
  }
  if (next.status !== 'inProgress') task.assignedEmployeeIds = []
  if (next.status === 'cancelled' || next.status === 'waiting') {
    delete task.delegateId
    delete task.delegationK
  }
  Object.assign(task, next)
}

export function enqueue<D extends Department>(s: GameState, department: D, type: DepartmentTasks[NoInfer<D>],
  clientId: string, priority: Priority, day: number, dueDay: number, complexity = 1, policyId: string | null = null) {
  check(complexity >= balance.complexity[0] && complexity <= balance.complexity[1], 'Invalid complexity')
  const base = (balance.workload[department] as Record<string, number>)[type]
  check(base, 'Unknown task')
  const sequence = s.nextSequence++
  const task = { id: 'task-' + sequence, caseId: policyId ?? clientId, department, type, clientId, policyId,
    placementId: null, priority, createdDay: day, dueDay, sequence, complexity, requiredWU: roundWU(base * complexity),
    completedWU: 0, assignedEmployeeIds: [], contributions: [], qualityModifier: 0, successModifier: 0,
    status: 'queued' } as Task
  s.tasks.push(task)
  return task
}

export function taskQuality(t: Task) {
  return t.completedWU ? t.contributions.reduce((a, c) => a + c.wu * c.quality, 0) / t.completedWU : 0
}
