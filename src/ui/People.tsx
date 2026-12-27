import { living as l, milestoneNames, traitDescriptions } from '../i18n/zh-TW'
import { getDepartmentLeaderSummary } from '../engine/employees/leader'
import { deriveEmployeeMood, isAbnormalMood } from '../engine/employees/mood'
import { present } from '../engine/tasks/delegation'
import { clientName } from './Business'
import { useState } from 'react'
import { ranks } from '../data/career'
import type { Floor } from '../data/office'
import { mentorshipPairs, nextRank, rankIndex } from '../engine/employees/career'
import { Crown, ChevronRight } from 'lucide-react'
import { balance } from '../data/balance'
import { rate } from '../engine/economy/ledger'
import type { Candidate, Department, Employee, GameState, Priority } from '../engine/types'
import { tr, copy, date, attributes, departments, departmentIds, money, person, tasks, traits } from '../i18n'
import { specialties, specialtyLabels, type Specialty } from '../data/specialties'
import { brokerage, dispatch } from '../state/gameStore'
import { navigate, notify, useUI } from '../state/uiStore'

const employeeTraits = (e: Candidate) => e.traits ?? (e.trait ? [e.trait] : [])
const trait = (e: Candidate) =>
  employeeTraits(e).map((id) => tr(traits[id].name)).join(copy('・', ' · ')) || tr('無特殊特質')

function Abilities({ employee: e }: { employee: Candidate }) {
  return (
    <>
      {employeeTraits(e).map((id) => (
        <p key={id} className="trait"><strong>{tr(traits[id].name)}</strong> {tr(traitDescriptions[id])}</p>
      ))}
    <div className="abilities">
      {Object.entries(attributes).map(([id, label]) => {
        const value = e.attributes[id as keyof typeof attributes]
        return (
          <div key={id}>
            {tr(label)}
            <b>{Math.round(value)}</b>
            <meter min="0" max="100" value={value} />
          </div>
        )
      })}
    </div>
    </>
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
function Recruit({ candidate: c, full, frozen }: { candidate: Candidate; full: boolean; frozen: boolean }) {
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
        <summary>{tr('六項能力')}</summary>
        <Abilities employee={c} />
      </details>
      <div className="row">
        <DepartmentSelect value={department} onChange={choose} />
        <button
          className="primary"
          disabled={full || frozen}
          onClick={() =>
            dispatch({ type: 'hireEmployee', department, candidateId: c.id }) &&
            notify(() => person(c) + ' ' + tr('已加入') + tr(departments[department]))
          }
        >
          {frozen ? tr('招募已凍結') : full ? tr('座位已滿') : tr('聘用')}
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
              dispatch({ type: 'appointHead', employeeId: e.id, department: e.department }) &&
              notify(() => tr('已任命') + person(e) + tr('為部門主管'))
            }
          >
            {tr('任命部門主管')}
          </button>
        )}
        {e.isDepartmentHead && (
          <button onClick={() => dispatch({ type: 'removeHead', department: e.department })}>
            {tr('卸任部門主管')}
          </button>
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
export function staffStatus(e: Employee, s: GameState) {
  return tr(
    e.attendanceStatus === 'present'
      ? l[deriveEmployeeMood(e, s)]
      : { on_leave: l.paid, sick_leave: l.sick, forced_rest: l.rest }[e.attendanceStatus],
  )
}
function Locate({ employee, game }: { employee: Employee; game: GameState }) {
  return <button className="locate" data-testid="locate-employee-btn" onClick={() => {
    if (!present(employee)) return notify(() => person(employee) + ' · ' + staffStatus(employee, game))
    navigate()
    useUI.setState({ activeFloor: employee.floorId as Floor, departmentFocus: null, locate: { id: employee.id } })
  }}>{tr('定位')}</button>
}

function Member({ employee: e, game }: { employee: Employee; game: GameState }) {
  return (
    <div className="member-row">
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
          {trait(e)}
        </small>
        <small>{staffStatus(e, game)}</small>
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
    <Locate employee={e} game={game} />
    </div>
  )
}
export function Staff({ game: s }: { game: GameState }) {
  const filters = ['all', 'abnormal', 'burnout', 'away'] as const
  const [filter, choose] = useState<(typeof filters)[number]>('all')
  const team = s.employees.filter(
    (e) =>
      filter === 'all' ||
      (filter === 'away'
        ? !present(e)
        : filter === 'burnout'
          ? e.fatigue >= 85 || e.attendanceStatus === 'forced_rest'
          : !present(e) || isAbnormalMood(deriveEmployeeMood(e, s))),
  )
  return (
    <>
      <h3>
        {tr('在職團隊 ·')} {s.employees.length}
      </h3>
      <div className="staff-filters">
        {filters.map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => choose(f)}>
            {tr(l[f])}
          </button>
        ))}
      </div>
      {!team.length && <p>{tr(l.none)}</p>}
      {departmentIds.map((dept) => {
        const members = team.filter((e) => e.department === dept).sort((a, b) =>
          rankIndex(b) - rankIndex(a) || Number(b.isDepartmentHead) - Number(a.isDepartmentHead),
        )
        if (filter !== 'all' && !members.length) return null
        const roster = s.employees.filter((e) => e.department === dept)
        const mood = roster.length ? Math.round(roster.reduce((sum, e) => sum + e.morale, 0) / roster.length) : '/'
        const summary = getDepartmentLeaderSummary(s, dept)
        const leader = roster.find((e) => e.id === (summary.deputyId ?? summary.leaderId))
        return (
          <details key={dept} className="department" open>
            <summary>
              <strong>{tr(departments[dept])} ({roster.length})</strong>
              <span>{tr('平均心情')} {mood}</span>
              <span className="leader">
                {summary.mode === 'vacant' || !leader
                  ? tr('主管空缺')
                  : (summary.mode === 'deputy' ? tr('代理主管') + ' (-30%)' : tr('部門主管')) + ' ' + person(leader)}
              </span>
              <small>
                <span title={tr('主管效率')}>E {summary.efficiencyE.toFixed(2)}x</span>
                <span title={tr('領導分數')}>L {summary.scoreL?.toFixed(1) ?? '/'}</span>
                <span>{tr('每日心情')} {summary.dailyMoodDelta > 0 && '+'}{summary.dailyMoodDelta.toFixed(2)}</span>
              </small>
            </summary>
            {members.map((e) => <Member game={s} employee={e} key={e.id} />)}
          </details>
        )
      })}
      <details>
        <summary>
          {tr(l.history)} · {s.resignedEmployees.length}
        </summary>
        {s.resignedEmployees.map((e) => (
          <div className="row" key={e.id}>
            {person(e)} · {tr(departments[e.department])}
            <small>{date(e.resignedDay!)}</small>
          </div>
        ))}
      </details>
      <h3>
        {tr('本月人選 ·')} {s.candidates.length}
      </h3>
      {!s.candidates.length && <p>{tr('下個月將有新的人選。')}</p>}
      {s.candidates.map((c) => (
        <Recruit key={c.id} candidate={c} frozen={s.company.hiringFreeze} full={s.employees.length >= s.office.headcountCap} />
      ))}
    </>
  )
}
export function Inspector({ game: s, employee: e }: { game: GameState; employee: Employee }) {
  const accounts = s.clients.filter((c) => c.primaryOwnerId === e.id && c.status === 'active')
  const work = s.tasks.filter((t) => t.assignedEmployeeIds.includes(e.id) && !('closedDay' in t))
  return (
    <>
      <div className="row">
        {trait(e)}
        <Locate employee={e} game={s} />
        <span>
          {tr('月薪')} {money(e.salary)}
        </span>
      </div>
      <h3>
        {tr('工作狀態')} · {staffStatus(e, s)}
      </h3>
      <div className="wellbeing">
        {[
          [tr('疲勞'), e.fatigue],
          [tr('士氣'), e.morale],
          [tr(l.pay), e.salarySatisfaction],
          [tr(l.pressure), e.delegationPressure],
        ].map(([name, value]) => (
          <div key={name}>
            {name}
            <b>{Math.round(Number(value))}</b>
          </div>
        ))}
      </div>
      <p>
        {tr(l.covering)} ·{' '}
        {s.clients
          .filter((c) => c.activeDelegateId === e.id)
          .map(clientName)
          .join(tr('、')) || '0'}
      </p>
      {!present(e) && (
        <>
          <strong>
            {tr(l.returnDay)} · {date(e.absenceEndDay!)}
          </strong>
          {accounts.length > 0 && (
            <details>
              <summary>
                {tr(l.cover)} · {accounts.filter((c) => c.activeDelegateId).length} / {accounts.length}
              </summary>
              {accounts.map((c) => {
                const cover = s.employees.find((x) => x.id === c.activeDelegateId)
                return (
                  <p key={c.id}>
                    {clientName(c)} · {cover ? tr(l.cover) + ' ' + person(cover) : tr(l.empty)}
                  </p>
                )
              })}
            </details>
          )}
        </>
      )}
      <div className="rescue">
        <button
          className="primary"
          disabled={!present(e)}
          onClick={() => dispatch({ type: 'grantPaidLeave', employeeId: e.id })}
        >
          {tr(l.leave)}
        </button>
        {(['raise', 'bonus'] as const).map((mode) => (
          <button
            key={mode}
            disabled={
              mode === 'raise'
                ? s.processedCommandIds.includes(`raise:${e.id}:${s.gameDay}`)
                : !['normal', 'warning'].includes(s.company.crisisStage) || s.ledger.some((entry) => entry.transactionKey === `spot-bonus:${e.id}:d${s.gameDay}`)
            }
            onClick={() => dispatch({ type: 'grantSpotRaiseOrBonus', employeeId: e.id, mode })}
          >
            {tr(l[mode])} · {mode === 'raise' ? '+8%' : money(rate(e.salary, 3000))}
          </button>
        ))}
      </div>
      <Career game={s} employee={e} />
      <h3>{tr('職涯里程碑')}</h3>
      <ol className="milestones">
        {[...e.careerMilestones].reverse().map(({day, kind, detail}, i) => {
          const title = kind === 'promoted' ? ranks.find(r => r.id === detail)?.name :
            kind === 'appointed_leader' ? departments[departmentIds.find(d => d === detail) ?? e.department] : undefined
          return <li key={i}><time>{date(day)}</time>{tr(milestoneNames[kind])}{title && ' · ' + tr(title)}</li>
        })}
      </ol>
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
      <p>{work.length ? work.map((t) => tr(tasks[t.type])).join(tr('、')) : tr('目前沒有指派的工作')}</p>
      <h3>{tr('六項能力')}</h3>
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
            <Member game={s} key={e.id} employee={e} />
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
