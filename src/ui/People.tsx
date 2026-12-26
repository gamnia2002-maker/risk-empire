import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { balance } from '../data/balance'
import { rate } from '../engine/economy/ledger'
import type { Candidate, Department, Employee, GameState, Priority } from '../engine/types'
import { attributes, departments, departmentIds, money, person, tasks, traits } from '../i18n/zh-TW'
import { specialties, specialtyLabels, type Specialty } from '../data/specialties'
import { brokerage, dispatch } from '../state/gameStore'
import { navigate, notify } from '../state/uiStore'

const trait = (e: Candidate) => (e.trait ? traits[e.trait].name : '無特殊特質')
function Abilities({ employee: e }: { employee: Candidate }) {
  return (
    <div className="abilities">
      {Object.entries(attributes).map(([id, label]) => {
        const value = e.attributes[id as keyof typeof attributes]
        return (
          <div key={id}>
            {label}
            <b>{value}</b>
            <meter min="0" max="100" value={value} />
          </div>
        )
      })}
    </div>
  )
}
function DepartmentSelect({ value, onChange }: { value: Department; onChange: (d: Department) => void }) {
  return (
    <select aria-label="所屬部門" value={value} onChange={(e) => onChange(e.target.value as Department)}>
      {departmentIds.map((d) => (
        <option key={d} value={d}>
          {departments[d]}
        </option>
      ))}
    </select>
  )
}
function Recruit({ candidate: c, full }: { candidate: Candidate; full: boolean }) {
  const [department, choose] = useState<Department>('CE')
  const cost = rate(c.salary, balance.staff.hiringCostBps)
  return (
    <article>
      <div className="row">
        <strong>{person(c)}</strong>
        <span>{trait(c)}</span>
      </div>
      <p>
        月薪 {money(c.salary)} ・ 招募費 {money(cost)}
      </p>
      <details>
        <summary>專業能力</summary>
        <Abilities employee={c} />
      </details>
      <div className="row">
        <DepartmentSelect value={department} onChange={choose} />
        <button
          className="primary"
          disabled={full}
          onClick={() =>
            dispatch({ type: 'hireEmployee', department, candidateId: c.id }) &&
            notify(person(c) + ' 已加入' + departments[department])
          }
        >
          {full ? '座位已滿' : '聘用'}
        </button>
      </div>
    </article>
  )
}
function Focus({ employee: e }: { employee: Employee }) {
  return (
    <small className="focus">
      {specialtyLabels[e.specialty]} · 熟練度 {Math.round(e.specialtyProficiency * 100)}%
    </small>
  )
}
function Member({ employee: e }: { employee: Employee }) {
  return (
    <button className="member" onClick={() => navigate('office', e.id)}>
      <span className={'avatar ' + e.department}>{person(e)[0]}</span>
      <span>
        <strong>{person(e)}</strong>
        <small>
          {departments[e.department]} ・ {trait(e)}
        </small>
        <Focus employee={e} />
      </span>
      <span>士氣 {Math.round(e.morale)}</span>
      <ChevronRight size={16} />
    </button>
  )
}
export function Staff({ game: s }: { game: GameState }) {
  return (
    <>
      <h3>在職團隊 · {s.employees.length}</h3>
      {s.employees.map((e) => (
        <Member employee={e} key={e.id} />
      ))}
      <h3>本月人選 · {s.candidates.length}</h3>
      {!s.candidates.length && <p>下個月將有新的人選。</p>}
      {s.candidates.map((c) => (
        <Recruit key={c.id} candidate={c} full={s.employees.length >= s.office.floors[0].seatIds.length} />
      ))}
    </>
  )
}
export function Inspector({ game: s, employee: e }: { game: GameState; employee: Employee }) {
  const work = s.tasks.filter((t) => t.assignedEmployeeIds.includes(e.id) && !('closedDay' in t))
  return (
    <>
      <div className="row">
        {trait(e)}
        <span>月薪 {money(e.salary)}</span>
      </div>
      <h3>專業分組</h3>
      <Focus employee={e} />
      <label className="row">
        專業小組
        <select
          value={e.specialty}
          onChange={(event) =>
            brokerage.assignSpecialty(e.id, event.target.value as Specialty) && notify('已調整專業小組')
          }
        >
          {specialties[e.department].map((id) => (
            <option key={id} value={id}>
              {specialtyLabels[id]}
            </option>
          ))}
        </select>
      </label>
      <p>改派其他小組後，熟練度會重設為 80%。</p>
      <h3>工作狀態</h3>
      <div className="row">
        士氣 {Math.round(e.morale)}
        <span>疲勞 {Math.round(e.fatigue)}</span>
      </div>
      <p>{work.length ? work.map((t) => tasks[t.type]).join('、') : '目前沒有指派的工作'}</p>
      <h3>專業能力</h3>
      <Abilities employee={e} />
      <div className="row">
        調整部門
        <DepartmentSelect
          value={e.department}
          onChange={(department) =>
            dispatch({ type: 'assignEmployeeDepartment', employeeId: e.id, department }) &&
            notify('已調任' + departments[department])
          }
        />
      </div>
      <button
        className="danger"
        onClick={() => {
          if (
            confirm('確定要解聘' + person(e) + '嗎？') &&
            dispatch({ type: 'fireEmployee', employeeId: e.id })
          )
            navigate()
        }}
      >
        解聘同仁
      </button>
    </>
  )
}
export function Workload({
  game: s,
  dept: d,
  detail = false,
}: {
  game: GameState
  dept: Department
  detail?: boolean
}) {
  const team = s.employees.filter((e) => e.department === d)
  const work = s.tasks.filter((t) => t.department === d && !('closedDay' in t))
  return (
    <article>
      {!detail && (
        <button className="link" onClick={() => navigate('office', null, d)}>
          {departments[d]} · {team.length} 人<ChevronRight size={18} />
        </button>
      )}
      <p>
        進行中 {work.filter((t) => t.status === 'inProgress').length} 件 ・ 積案{' '}
        {work.filter((t) => t.status !== 'inProgress').length} 件 ・ 逾期{' '}
        {work.filter((t) => t.dueDay < s.gameDay).length} 件
      </p>
      <div className="row">
        剩餘工作量 {Math.ceil(work.reduce((n, t) => n + t.requiredWU - t.completedWU, 0))}
        <select
          aria-label={departments[d] + '優先順序'}
          value={s.departmentPriorities[d]}
          onChange={(e) =>
            dispatch({
              type: 'setDepartmentPriority',
              department: d,
              priority: Number(e.target.value) as Priority,
            })
          }
        >
          {['最高', '高', '一般', '低', '最低'].map((p, i) => (
            <option value={i} key={p}>
              {p}優先
            </option>
          ))}
        </select>
      </div>
      {detail && (
        <>
          <h3>部門成員</h3>
          {team.map((e) => (
            <Member key={e.id} employee={e} />
          ))}
          {!team.length && <button onClick={() => navigate('staff')}>招募人才</button>}
          <h3>待辦工作 · {work.length}</h3>
          {work.map((t) => (
            <div className="row" key={t.id}>
              {tasks[t.type]}
              <small>
                {t.status === 'waiting' ? '等待回覆' : t.status === 'queued' ? '待處理' : '進行中'} ・{' '}
                {Math.floor((t.completedWU / t.requiredWU) * 100)}%
              </small>
            </div>
          ))}
        </>
      )}
    </article>
  )
}
