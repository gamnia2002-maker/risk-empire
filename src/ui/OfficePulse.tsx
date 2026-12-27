import { Activity, ChevronRight, BellRing } from 'lucide-react'
import { useState } from 'react'
import type { GameState } from '../engine/types'
import { copy, date, departments, eventName, person, tr } from '../i18n'
import { living as l, officeActivityCopy } from '../i18n/zh-TW'
import { navigate, useUI } from '../state/uiStore'
import { present } from '../engine/tasks/delegation'
import { staffStatus } from './People'

function urgent(s: GameState) {
  const event = s.events.pending[0]
  if (event)
    return {
      text: eventName(event.templateId),
      jump: () => useUI.setState({ decision: event.eventInstanceId }),
    }
  const employee =
    s.employees.find((e) => present(e) && e.fatigue >= 85) ?? s.employees.find((e) => !present(e))
  if (employee)
    return {
      text: person(employee) + ' · ' + staffStatus(employee, s),
      jump() {
        navigate('office', employee.id)
        useUI.setState({ activeFloor: employee.floorId as 1 | 2 | 3 | 4 })
      },
    }
  const vip = s.clients.find(
    (c) => c.status === 'active' && c.size === 'large' && (!c.primaryOwnerId || !c.backupOwnerId),
  )
  if (vip)
    return {
      text: tr(vip.primaryOwnerId ? l.missing : l.noOwner) + ' · ' + copy(vip.shortNameZh, vip.shortNameEn),
      jump() {
        navigate('clients')
        useUI.setState({ selectedClientId: vip.id })
      },
    }
}

export function OfficePulse({ game: s }: { game: GameState }) {
  const [open, toggle] = useState(false)
  const alert = urgent(s)
  const staff = [...s.employees, ...s.resignedEmployees]
  return (
    <>
      {alert && (
        <button className="smart-alert" onClick={alert.jump}>
          <BellRing size={16} />
          <span>{alert.text}</span>
          <ChevronRight size={16} />
        </button>
      )}
      <div className="activity-feed">
        <button aria-label={tr(l.activity)} aria-expanded={open} onClick={() => toggle(!open)}>
          <Activity size={17} />
          <span>{tr(l.activity)}</span>
          <span>{tr(l.shortActivity)}</span>
        </button>
        {open && (
          <ol>
            {!s.recentOfficeActivities.length && <li>{tr(l.quiet)}</li>}
            {s.recentOfficeActivities
              .slice()
              .reverse()
              .map(({ type, day, targetId, params }) => {
                const client = s.clients.find((c) => c.id === targetId)
                const employee = staff.find((e) => e.id === (params.employeeId ?? targetId))
                const dept = Object.entries(departments).find(([id]) => id === targetId)
                return (
                  <li key={[day, type, targetId].join(':')}>
                    <time>{date(day)}</time>
                    <div>
                      <strong>
                        {[
                          client && copy(client.shortNameZh, client.shortNameEn),
                          employee && person(employee),
                          dept && tr(dept[1]),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </strong>
                      {tr(officeActivityCopy[type])}
                    </div>
                  </li>
                )
              })}
          </ol>
        )}
      </div>
    </>
  )
}
