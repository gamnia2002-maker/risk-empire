import { living as l, crisisLabels, equipmentBonuses } from '../i18n/zh-TW'
import { backupProficiency, present } from '../engine/tasks/delegation'
import { bonusPolicies, type BonusPolicy } from '../data/career'
import { evaluateCompanyLevel } from '../engine/employees/career'
import { useEffect, useState } from 'react'
import { brokerage, dispatch } from '../state/gameStore'
import { notify, useUI } from '../state/uiStore'
import { renewalLabels, negotiationLabels, specialtyLabels } from '../data/specialties'
import { gameMonth } from '../engine/clock'
import { profitSince } from '../engine/economy/ledger'
import {
  computeCashRunwayDays, previewLayoff, previewSalaryCut, previewSellEquipment, totalArrears, type CutRate,
} from '../engine/economy/survival'
import { monthlyExpenses } from '../engine/economy/payroll'
import { balance } from '../data/balance'
import type { Client, GameState, RenewalStrategy, RiStance } from '../engine/types'
import { tr, copy, days, equipment, categories, date, departments, departmentIds, person, lines, money } from '../i18n'

export const clientName = (c: Client) => copy(c.companyNameZh, c.companyNameEn)
function Strategy({ client: c, game }: { client: Client; game: GameState }) {
  const [team, setTeam] = useState(c.taskForce)
  const changed = team.length !== c.taskForce.length || team.some((id) => !c.taskForce.includes(id))
  return (
    <details className="strategy">
      <summary>
        {tr('客戶策略 ·')}{' '}
        {c.taskForce.length ? tr('專案小組') + ' ' + c.taskForce.length + ' ' + tr('人') : tr('尚未組隊')}
      </summary>
      {c.status === 'active' && (
        <label>
          {tr('續保防禦策略')}
          <select
            value={c.renewalStrategy ?? ''}
            onChange={(e) => brokerage.setRenewalStrategy(c.id, e.target.value as RenewalStrategy)}
          >
            <option value="" disabled>
              {tr('選擇策略')}
            </option>
            {Object.entries(renewalLabels).map(([id, name]) => (
              <option key={id} value={id}>
                {tr(name)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {tr('臨分市場協商')}
        <select
          value={c.riNegotiation ?? ''}
          onChange={(e) => brokerage.setRiNegotiation(c.id, e.target.value as RiStance)}
        >
          <option value="" disabled>
            {tr('選擇立場')}
          </option>
          {Object.entries(negotiationLabels).map(([id, name]) => (
            <option key={id} value={id}>
              {tr(name)}
            </option>
          ))}
        </select>
      </label>
      <h4>{tr('跨部門專案小組')}</h4>
      <p>{tr('至少選兩個部門，每部門限一人。')}</p>
      {departmentIds.map((d) => {
        const members = game.employees.filter((e) => e.department === d)
        const assigned = members.find((e) => team.includes(e.id))?.id
        return (
          <label key={d}>
            {tr(departments[d])}
            <select
              disabled={!members.length}
              value={assigned ?? ''}
              onChange={(e) => {
                const others = team.filter((id) => id !== assigned)
                setTeam(e.target.value ? [...others, e.target.value] : others)
              }}
            >
              <option value="">{members.length ? tr('未指派') : tr('尚無同仁')}</option>
              {members.map((e) => (
                <option key={e.id} value={e.id}>
                  {person(e)} · {tr(specialtyLabels[e.specialty])}
                </option>
              ))}
            </select>
          </label>
        )
      })}
      <button
        className="primary"
        disabled={!changed || team.length === 1}
        onClick={() =>
          brokerage.assignTaskForce(c.id, team) &&
          notify(() => (team.length ? tr('已更新專案小組') : tr('已解散專案小組')))
        }
      >
        {team.length || !c.taskForce.length ? tr('套用小組') : tr('解散小組')}
      </button>
    </details>
  )
}
function Contacts({ game: s, client: c }: { game: GameState; client: Client }) {
  const backup = s.employees.find((e) => e.id === c.backupOwnerId)
  const owner = s.employees.find((e) => e.id === c.primaryOwnerId)
  return (
    <div className="contacts">
      <div className="row">
        {c.size === 'large' && <b>VIP</b>}
        {tr(l.owner)}
        {owner ? (
          person(owner)
        ) : (
          <select
            aria-label={tr(l.owner)}
            value=""
            onChange={(event) =>
              dispatch({ type: 'reassignClientOwner', clientId: c.id, employeeId: event.target.value })
            }
          >
            <option value="" disabled>
              {tr('未指派')}
            </option>
            {s.employees
              .filter((e) => present(e) && e.department === 'CE')
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {person(e)}
                </option>
              ))}
          </select>
        )}
      </div>
      <label className="row">
        {tr(l.backup)}
        <select
          value={c.backupOwnerId ?? ''}
          onChange={(event) =>
            dispatch({ type: 'assignBackupContact', clientId: c.id, employeeId: event.target.value || null })
          }
        >
          <option value="">{tr('未指派')}</option>
          {s.employees
            .filter((e) => e.id !== c.primaryOwnerId)
            .map((e) => (
              <option key={e.id} value={e.id}>
                {person(e)}
              </option>
            ))}
        </select>
      </label>
      <small className="proficiency">
        K {backup && backupProficiency(backup).toFixed(2) + ' · '}0.95 → 1.00
      </small>
    </div>
  )
}
export function Clients({ game: s }: { game: GameState }) {
  const selected = useUI((ui) => ui.selectedClientId)
  useEffect(() => {
    if (selected) document.getElementById('client-' + selected)?.scrollIntoView({ block: 'start' })
  }, [selected])
  const open = s.opportunities.filter((o) => o.status === 'open')
  const active = s.policies.filter((p) => p.status === 'active').sort((a, b) => a.expiryDay - b.expiryDay)
  const clients = new Map(s.clients.map((c) => [c.id, c]))
  function client(id: string) {
    const c = clients.get(id)!
    return (
      <div className="row">
        <strong>{clientName(c)}</strong>
        <span>
          {tr('信任度')} {Math.round(c.trust)}
        </span>
      </div>
    )
  }
  return (
    <>
      <p className="fiction">{tr(l.fiction)}</p>
      <h3>
        {tr('洽談中商機 ·')} {open.length}
      </h3>
      {!open.length && <p>{tr('目前沒有洽談中的商機。')}</p>}
      {open.map((o) => (
        <article key={o.id}>
          {client(o.clientId)}
          <p>
            {tr('提案期限')}　{date(o.expiresDay)}
          </p>
          {clients.get(o.clientId)?.size === 'large' && (
            <Strategy game={s} client={clients.get(o.clientId)!} />
          )}
        </article>
      ))}
      <h3>
        {tr('有效保單 ·')} {active.length}
      </h3>
      {!active.length && <p>{tr('目前沒有有效保單。')}</p>}
      {active.map((p) => (
        <article
          key={p.id}
          id={'client-' + p.clientId}
          className={selected === p.clientId ? 'selected-client' : ''}
        >
          {client(p.clientId)}
          <p>{p.lines.map((l) => tr(lines[l])).join(tr('、'))}</p>
          <small>
            {tr('保費')} {money(p.premium)} {copy('・ 第', '· Term')} {p.term} {tr('期')}
          </small>
          <div className="row">
            {date(p.expiryDay)} {tr('到期')}
            <b>
              {p.renewalTaskId
                ? tr('續保處理中')
                : p.expiryDay - s.gameDay <= balance.opportunities.renewalLeadDays
                  ? tr('即將到期')
                  : tr('保障中')}
            </b>
          </div>
          <Contacts game={s} client={clients.get(p.clientId)!} />
          <Strategy game={s} client={clients.get(p.clientId)!} />
        </article>
      ))}
    </>
  )
}
export const cutoff = (s: GameState) =>
  gameMonth(s.gameDay) === 1 ? -1 : (gameMonth(s.gameDay) - 1) * balance.time.daysPerMonth
export function CeoName({ name }: { name: string }) {
  const [draft, edit] = useState(name)
  const ceoName = draft.trim()
  return (
    <form className="row ceo" onSubmit={(event) => {
      event.preventDefault()
      if (dispatch({ type: 'setCeoName', ceoName })) edit(ceoName)
    }}>
      <label>
        {tr('執行長姓名')}
        <input value={draft} maxLength={32} required
          onChange={(event) => edit(event.target.value.replace(/[^a-zA-Z .'-]/g, ''))} />
      </label>
      <button disabled={!/[a-zA-Z]/.test(ceoName) || ceoName === name}>{tr('儲存姓名')}</button>
    </form>
  )
}


function signed(n: number, digits = 0) {
  return (n > 0 ? '+' : '') + n.toFixed(digits)
}

function RunwayChange({ before, after }: { before: GameState; after: GameState }) {
  const delta = computeCashRunwayDays(after) - computeCashRunwayDays(before)
  return (
    <div className="row">
      {tr('跑道變化')}
      <b>{delta > 0 && Number.isFinite(delta) && '+'}{days(delta)}</b>
    </div>
  )
}

function Survival({ game: s }: { game: GameState }) {
  const [rate, setRate] = useState<CutRate>(0.05)
  const [employeeId, selectEmployee] = useState('')
  const [equipmentId, selectEquipment] = useState('')
  if (!s.employees.length) return null
  const cut = previewSalaryCut(s, rate)
  const reduced = s.employees.some((e) => e.salary < e.baseSalary)
  const frozen = s.company.hiringFreeze
  const afterCut = s.employees.map((e, i) => ({ ...e, salary: cut.employees[i]!.salary }))
  const averageImpact = (field: 'morale' | 'loyalty') => signed(
    cut.employees.reduce((sum, row, i) => {
      const e = s.employees[i]!
      return sum + row[field] - (field === 'morale' ? e.morale : e.attributes.loyalty)
    }, 0) / s.employees.length, 1,
  )
  const employee = s.employees.find((e) => e.id === employeeId) ?? s.employees[0]!
  const layoff = previewLayoff(s, employee.id)
  const item = s.equipment.find((e) => e.id === equipmentId) ?? s.equipment[0]
  const sale = item && previewSellEquipment(s, item.id)
  return (
    <section className="survival">
      <h3>{tr('營運求生決策')}</h3>
      <div className="row">
        {tr(frozen ? '招募已凍結' : '招募開放中')}
        <button onClick={() => dispatch({ type: 'toggleHiringFreeze', enabled: !frozen })}>
          {tr(frozen ? '恢復招募' : '凍結招募')}
        </button>
      </div>
      <div className="row">
        {tr(reduced ? '已減薪' : '原薪')}
        <button disabled={!reduced} onClick={() => dispatch({ type: 'restoreSalaries' })}>
          {tr('恢復原薪')}
        </button>
      </div>
      <article>
        <label className="row">{tr('減薪比例')}
          <select value={rate} onChange={(e) => setRate(Number(e.target.value) as CutRate)}>
            {[0.05, 0.1, 0.15, 0.2].map((r) => <option key={r} value={r}>{r * 100}%</option>)}
          </select>
        </label>
        <h4>{tr('決策影響預覽')}</h4>
        <div className="row">{tr('每月節省')}<b>{money(cut.monthlySavings)}</b></div>
        <RunwayChange before={s} after={{ ...s, employees: afterCut }} />
        <div className="row">{tr('平均士氣變化')}<b>{averageImpact('morale')}</b></div>
        <div className="row">{tr('平均忠誠度變化')}<b>{averageImpact('loyalty')}</b></div>
        <p>{tr('減薪間隔 30 天，最低為原薪的 70%。積欠薪資不會減少。')}</p>
        {cut.cooldownDays > 0 && <p>{tr('距下次減薪')} {days(cut.cooldownDays)}</p>}
        <button disabled={!!cut.cooldownDays || !cut.monthlySavings}
          onClick={() => dispatch({ type: 'cutSalaries', rate })}>{tr('確認減薪')}</button>
      </article>
      <article>
        <label className="row">{tr('資遣同仁')}
          <select value={employee.id} onChange={(e) => selectEmployee(e.target.value)}>
            {s.employees.map((e) => <option key={e.id} value={e.id}>{person(e)}</option>)}
          </select>
        </label>
        <h4>{tr('決策影響預覽')}</h4>
        <div className="row">{tr('資遣費')}<b>{money(layoff.severance)}</b></div>
        <div className="row">{tr('積欠薪資')}<b>{money(layoff.owedArrears)}</b></div>
        <div className="row">{tr('支付總額')}<b>{money(layoff.totalCost)}</b></div>
        <div className="row">{tr('每月節省')}<b>{money(employee.salary)}</b></div>
        <RunwayChange before={s} after={{
          ...s, company: { ...s.company, cash: s.company.cash - layoff.totalCost },
          employees: s.employees.filter((e) => e.id !== employee.id),
        }} />
        <p>{tr(layoff.affordable ? '現金足夠' : '現金不足')}</p>
        {s.employees.length === 1 && <p>{tr('資遣最後一位同仁將使公司破產。')}</p>}
        <button className="danger" disabled={!layoff.affordable}
          onClick={() => dispatch({ type: 'layoffEmployee', employeeId: employee.id })}>
          {tr('確認資遣')}
        </button>
      </article>
      <article>
        <label className="row">{tr('出售設備')}
          {item && <select value={item.id} onChange={(e) => selectEquipment(e.target.value)}>
            {s.equipment.map((e) => (
              <option key={e.id} value={e.id}>{tr(equipment[e.type].name)} · {e.floorId}F · {e.slotId}</option>
            ))}
          </select>}
        </label>
        {item && sale ? (
          <>
            <h4>{tr('決策影響預覽')}</h4>
            <div className="row">
              {tr('回收金額')} ({Math.round(sale.salvage / equipment[item.type].cost * 100)}%)
              <b>{money(sale.salvage)}</b>
            </div>
            <div className="row">{tr('每月節省')}<b>{money(sale.monthlySavings)}</b></div>
            <p>{tr('失去加成')} · {tr(equipmentBonuses[item.type])}</p>
            <button onClick={() => dispatch({ type: 'sellEquipment', equipmentId: item.id })}>
              {tr('確認出售')}
            </button>
          </>
        ) : <p>{tr('目前沒有可出售的設備。')}</p>}
      </article>
    </section>
  )
}

export function Finance({ game: s }: { game: GameState }) {
  const level = evaluateCompanyLevel(s)
  const labels = { staff: tr('人力'), reputation: tr('聲譽'), cash: tr('現金儲備'), heads: tr('部門主管數') }
  const policy = bonusPolicies[s.annualBonusPolicy]
  const burn = monthlyExpenses(s),
    since = cutoff(s)
  const amounts = new Map<string, number>()
  const ledger = new Map(s.ledger.map((e) => [e.transactionKey, e]))
  const sources = new Map(s.receivables.map((r) => [r.id, r.source.kind]))
  for (const entry of s.ledger) {
    if (entry.day <= since) continue
    const reversal = entry.kind === 'reversal'
    const e = reversal ? ledger.get(entry.reversesKey)! : entry
    if (e.kind === 'collection') continue
    const key = e.kind === 'revenue' ? sources.get(e.receivableId)! : e.kind
    amounts.set(key, (amounts.get(key) ?? 0) + e.amount * (reversal ? -1 : 1))
  }
  const open = s.receivables.filter((r) => r.status === 'open')
  const rows = Object.entries(categories).map(([k, label]) => (
    <div className="row posting" key={k}>
      {tr(label)}
      <b>{money(amounts.get(k) ?? 0)}</b>
    </div>
  ))
  return (
    <>
      <div className="runway row">
        {tr('現金跑道')}<strong>{days(computeCashRunwayDays(s))}</strong>
      </div>
      {s.company.crisisStage !== 'normal' && (
        <section className="crisis" role="status">
          <strong>{tr(crisisLabels[s.company.crisisStage])}</strong>
          <div className="row">{tr('現金為負天數')}<b>{s.company.negativeCashDays}</b></div>
          <div className="row">{tr('積欠薪資')}<b>{money(totalArrears(s))}</b></div>
        </section>
      )}
      <CeoName name={s.company.ceoName} />
      <Survival game={s} />
      <h3>
        {tr('公司等級 · Lv.')}
        {level.level} {tr(level.name)}
      </h3>
      <p>
        {level.next
          ? tr('升至 Lv.') + (level.level + 1) + ' ' + tr(level.next) + ' ' + tr('的條件')
          : tr('已達最高等級')}
      </p>
      <ul className="criteria">
        {level.checklist.map(({ key, actual, required, met }) => (
          <li key={key} className="row posting">
            <div>
              {labels[key]}
              <small className={met ? 'met' : ''}>{met ? tr('已達成') : tr('未達成')}</small>
            </div>
            <b>
              {actual.toLocaleString('zh-TW')} / {required.toLocaleString('zh-TW')}
            </b>
          </li>
        ))}
      </ul>
      <label className="row">
        {tr('年終獎金政策')}
        <select
          value={s.annualBonusPolicy}
          onChange={(e) => brokerage.setAnnualBonusPolicy(e.target.value as BonusPolicy)}
        >
          {Object.entries(bonusPolicies).map(([id, p]) => (
            <option key={id} value={id}>
              {tr(p.name)}
            </option>
          ))}
        </select>
      </label>
      <p>
        {tr('按月薪總額的')} {policy.bps / 100}
        {tr('% 發放，士氣')} {policy.morale > 0 ? '+' : ''}
        {policy.morale}
        {tr('。')}
      </p>
      <h3>{tr('資金概況')}</h3>
      <div className="row">
        {tr('應收帳款 ·')} {open.length} {tr('筆')}
        <b>{money(open.reduce((n, r) => n + r.amount, 0))}</b>
      </div>
      <div className="row">
        {tr('每月固定支出')}
        <b>{money(burn)}</b>
      </div>
      <h3>
        {tr('本月損益 ·')} {money(profitSince(s, since))}
      </h3>
      <p>{tr('依已入帳金額計算，每月底列支薪資與固定費用。')}</p>
      <h4>{tr('經紀收入')}</h4>
      {rows.slice(0, 5)}
      <h4>{tr('營業支出')}</h4>
      {rows.slice(5)}
    </>
  )
}
