import type { CareerMilestone, Employee } from '../types'

export function recordMilestone(emp: Employee, day: number, kind: CareerMilestone['kind'], detail?: string) {
  emp.careerMilestones.push(detail === undefined ? { day, kind } : { day, kind, detail })
  if (emp.careerMilestones.length > 20) emp.careerMilestones.splice(0, emp.careerMilestones.length - 20)
}
