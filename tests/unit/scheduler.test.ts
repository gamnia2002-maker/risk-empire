import { expect, test, vi } from 'vitest'
import { createInitialState } from '../../src/engine/simulation'
import { assignWork, progressWork, queueTasks } from '../../src/engine/tasks/scheduler'
import { enqueue, transition, taskQuality } from '../../src/engine/tasks/taskMachine'

test('priority, deadline and sequence order, preemption and waiting', () => {
  const s = createInitialState(0)
  const a = enqueue(s,'Claim','ordinaryClaim','C001',2,1,15)
  progressWork(assignWork(s,queueTasks(s,1),1),1,vi.fn())
  const prior = a.completedWU
  expect(prior).toBeGreaterThan(0)
  const b = enqueue(s,'Claim','majorClaim','C001',0,2,60)
  const c = enqueue(s,'Claim','ordinaryClaim','C001',2,2,10)
  const d = enqueue(s,'Claim','ordinaryClaim','C001',2,2,10)
  const queue = queueTasks(s,2)
  expect(queue).toEqual([b,c,d,a])
  progressWork(assignWork(s,queue,2),2,vi.fn())
  expect(a.completedWU).toBe(prior)
  transition(b,{ status:'waiting', reason:'market', reviewDay:4 })
  expect(queueTasks(s,3)).toEqual([c,d,a])
  expect(queueTasks(s,4)[0]).toBe(b)
})

test('completion callback fires once and closed tasks are terminal', () => {
  const s = createInitialState(0)
  const t = enqueue(s,'CE','maintenance','C001',3,1,30)
  const callback = vi.fn()
  for (const day of [1,2]) progressWork(assignWork(s,queueTasks(s,day),day),day,callback)
  expect(callback).toHaveBeenCalledOnce()
  expect(taskQuality(t)).toBeCloseTo(t.contributions[0]!.quality)
  expect(() => transition(t,{ status:'queued' })).toThrow()
})
