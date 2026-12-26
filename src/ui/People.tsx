import { useState } from 'react'
import { ranks } from '../data/career'
import type { Floor } from '../data/office'
import { mentorshipPairs, nextRank, rankIndex } from '../engine/employees/career'
import { Crown, ChevronRight } from 'lucide-react'
import { balance } from '../data/balance'
import { rate } from '../engine/economy/ledger'
import type { Candidate, Department, Employee, GameState, Priority } from '../engine/types'
import { tr, attributes, departments, departmentIds, money, person, tasks, traits } from '../i18n'
import { specialties, specialtyLabels, type Specialty } from '../data/specialties'
import { brokerage, dispatch } from '../state/gameStore'
import { navigate, notify, useUI } from '../state/uiStore'

const trait = (e: Candidate) => (e.trait ? tr(traits[e.trait].name) : tr('無特殊特質'))
function Abilities({ employee: e }: { employee: Candidate }) {
  return (
    <div className="abilities">
      {Object.entries(attributes).map(([id, label]) => {
        const value = e.attributes[id as keyof typeof attributes]
        return (
          <div key={id}>
            {tr(label)}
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
    <select
      aria-label={tr('所屬部門')}
      value={value}
      onChange={(e) => onChange(e.target.value as Department)}
    >
      {departmentIds.map((d) => (
        <option key={d} value={d}>
          {tr(departments[d])}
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
        {tr('月薪')} {money(c.salary)} {tr('・ 招募費')} {money(cost)}
      </p>
      <details>
        <summary>{tr('專業能力')}</summary>
        <Abilities employee={c} />
      </details>
      <div className="row">
        <DepartmentSelect value={department} onChange={choose} />
        <button
          className="primary"
          disabled={full}
          onClick={() =>
            dispatch({ type: 'hireEmployee', department, candidateId: c.id }) &&
            notify(() => person(c) + ' ' + tr('已加入') + tr(departments[department]))
          }
        >
          {full ? tr('座位已滿') : tr('聘用')}
        </button>
      </div>
    </article>
  )
}
function Focus({ employee: e }: { employee: Employee }) {
  return (
    <small className="focus">
      {tr(specialtyLabels[e.specialty])} {tr('· 熟練度')} {Math.round(e.specialtyProficiency * 100)}%
    </small>
  )
}
function Rank({ employee: e }: { employee: Employee }) {
  return (
    <span className="rank">
      {e.isDepartmentHead && <Crown size={16} aria-label={tr('現任部門主管')} />}
      {tr(ranks[rankIndex(e)]!.name)}
    </span>
  )
}

function Career({ game, employee: e }: { game: GameState; employee: Employee }) {
  const next = nextRank(e)
  const partners = mentorshipPairs(game).flatMap(({ mentorId, juniorId }) =>
    mentorId === e.id ? [juniorId] : juniorId === e.id ? [mentorId] : [],
  )
  return (
    <>
      <div className="row">
        <Rank employee={e} />
        {next && e.experience >= next.experience && (
          <button
            className="primary"
            onClick={() => brokerage.promoteEmployee(e.id) && notify(() => tr('已升遷為') + tr(next.name))}
          >
            {tr('升遷')}
          </button>
        )}
        {!next && !e.isDepartmentHead && (
          <button
            className="primary"
            onClick={() =>
              brokerage.assignDepartmentHead(e.id, e.department) &&
              notify(() => tr('已任命') + person(e) + tr('為部門主管'))
            }
          >
            {tr('任命部門主管')}
          </button>
        )}
        {e.isDepartmentHead && (
          <small>
            {tr('現任')}
            {tr(departments[e.department])}
            {tr('主管')}
          </small>
        )}
      </div>
      <div className="row">
        {tr('經驗值')} {e.experience}
        {next && ' / ' + next.experience}
        <small>{next ? tr('下一職級 ·') + ' ' + tr(next.name) : tr('最高職級')}</small>
      </div>
      <progress
        aria-label={tr('升遷進度')}
        value={e.experience}
        max={next?.experience ?? ranks.at(-1)!.experience}
      />
      {!!partners.length && (
        <p>
          {tr('師徒帶教 ·')} {rankIndex(e) >= 2 ? tr('指導') : tr('導師')}{' '}
          {game.employees
            .filter((p) => partners.includes(p.id))
            .map((p) => person(p))
            .join(tr('、'))}
        </p>
      )}
      {game.office.unlockedFloors.length > 1 && (
        <label className="row">
          {tr('工作樓層')}
          <select
            value={e.floorId}
            onChange={(event) => {
              const activeFloor = Number(event.target.value) as Floor
              if (brokerage.assignEmployeeFloor(e.id, activeFloor)) useUI.setState({ activeFloor })
            }}
          >
            {game.office.unlockedFloors.map((f) => (
              <option key={f} value={f}>
                {f}F
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  )
}
function Member({ employee: e }: { employee: Employee }) {
  return (
    <button
      className="member"
      onClick={() => {
        useUI.setState({ activeFloor: e.floorId as Floor })
        navigate('office', e.id)
      }}
    >
      <span className={'avatar ' + e.department}>{person(e)[0]}</span>
      <span>
        <strong>{person(e)}</strong> <Rank employee={e} />
        <small>
          {tr(departments[e.department])} ・ {trait(e)}
        </small>
        <Focus employee={e} />
      </span>
      <span>
        {e.floorId}F
        <small>
          {tr('士氣')} {Math.round(e.morale)}
        </small>
      </span>
      <ChevronRight size={16} />
    </button>
  )
}
export function Staff({ game: s }: { game: GameState }) {
  return (
    <>
      <h3>
        {tr('在職團隊 ·')} {s.employees.length}
      </h3>
      {s.employees.map((e) => (
        <Member employee={e} key={e.id} />
      ))}
      <h3>
        {tr('本月人選 ·')} {s.candidates.length}
      </h3>
      {!s.candidates.length && <p>{tr('下個月將有新的人選。')}</p>}
      {s.candidates.map((c) => (
        <Recruit key={c.id} candidate={c} full={s.employees.length >= s.office.headcountCap} />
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
        <span>
          {tr('月薪')} {money(e.salary)}
        </span>
      </div>
      <Career game={s} employee={e} />
      <h3>{tr('專業分組')}</h3>
      <Focus employee={e} />
      <label className="row">
        {tr('專業小組')}
        <select
          value={e.specialty}
          onChange={(event) =>
            brokerage.assignSpecialty(e.id, event.target.value as Specialty) &&
            notify(() => tr('已調整專業小組'))
          }
        >
          {specialties[e.department].map((id) => (
            <option key={id} value={id}>
              {tr(specialtyLabels[id])}
            </option>
          ))}
        </select>
      </label>
      <p>{tr('改派其他小組後，熟練度會重設為 80%。')}</p>
      <h3>{tr('工作狀態')}</h3>
      <div className="row">
        {tr('士氣')} {Math.round(e.morale)}
        <span>
          {tr('疲勞')} {Math.round(e.fatigue)}
        </span>
      </div>
      <p>{work.length ? work.map((t) => tr(tasks[t.type])).join(tr('、')) : tr('目前沒有指派的工作')}</p>
      <h3>{tr('專業能力')}</h3>
      <Abilities employee={e} />
      <div className="row">
        {tr('調整部門')}
        <DepartmentSelect
          value={e.department}
          onChange={(department) =>
            dispatch({ type: 'assignEmployeeDepartment', employeeId: e.id, department }) &&
            notify(() => tr('已調任') + tr(departments[department]))
          }
        />
      </div>
      <button
        className="danger"
        onClick={() => {
          if (
            confirm(tr('確定要解聘') + person(e) + tr('嗎？')) &&
            dispatch({ type: 'fireEmployee', employeeId: e.id })
          )
            navigate()
        }}
      >
        {tr('解聘同仁')}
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
          {tr(departments[d])} · {team.length} {tr('人')}
          <ChevronRight size={18} />
        </button>
      )}
      <p>
        {tr('進行中')} {work.filter((t) => t.status === 'inProgress').length} {tr('件 ・ 積案')}{' '}
        {work.filter((t) => t.status !== 'inProgress').length} {tr('件 ・ 逾期')}{' '}
        {work.filter((t) => t.dueDay < s.gameDay).length} {tr('件')}
      </p>
      <div className="row">
        {tr('剩餘工作量')} {Math.ceil(work.reduce((n, t) => n + t.requiredWU - t.completedWU, 0))}
        <select
          aria-label={tr(departments[d]) + tr('優先順序')}
          value={s.departmentPriorities[d]}
          onChange={(e) =>
            dispatch({
              type: 'setDepartmentPriority',
              department: d,
              priority: Number(e.target.value) as Priority,
            })
          }
        >
          {[tr('最高'), tr('高'), tr('一般'), tr('低'), tr('最低')].map((p, i) => (
            <option value={i} key={p}>
              {p}
              {tr('優先')}
            </option>
          ))}
        </select>
      </div>
      {detail && (
        <>
          <h3>{tr('部門成員')}</h3>
          {team.map((e) => (
            <Member key={e.id} employee={e} />
          ))}
          {!team.length && <button onClick={() => navigate('staff')}>{tr('招募人才')}</button>}
          <h3>
            {tr('待辦工作 ·')} {work.length}
          </h3>
          {work.map((t) => (
            <div className="row" key={t.id}>
              {tr(tasks[t.type])}
              <small>
                {t.status === 'waiting'
                  ? tr('等待回覆')
                  : t.status === 'queued'
                    ? tr('待處理')
                    : tr('進行中')}{' '}
                ・ {Math.floor((t.completedWU / t.requiredWU) * 100)}%
              </small>
            </div>
          ))}
        </>
      )}
    </article>
  )
}
