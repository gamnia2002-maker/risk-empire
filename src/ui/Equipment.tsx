import { X } from 'lucide-react'
import { useState } from 'react'
import { balance as b } from '../data/balance'
import { monthlyExpenses } from '../engine/economy/payroll'
import type { EquipmentType, GameState, Installation } from '../engine/types'
import { equipment, money, person } from '../i18n/zh-TW'
import { dispatch } from '../state/gameStore'
import { notify } from '../state/uiStore'

const benefits = {
  ergonomic: '降低工作疲勞',
  dualMonitor: '提升文件處理效率',
  coffeeBar: '加快體力恢復',
  itSystem: '提升營運效率',
  meetingRoom: '強化業務與再保協作',
  claimRoom: '提升重大理賠處理品質',
}
function Item({ game: s, type }: { game: GameState; type: EquipmentType }) {
  const [selected, choose] = useState('')
  const owned = s.equipment.filter((i) => i.type === type)
  const free = s.employees.filter((e) => !s.equipment.some((i) => 'employeeId' in i && i.employeeId === e.id))
  const employeeId = free.find((e) => e.id === selected)?.id ?? free[0]?.id
  const desk = s.office.floors[0].slotIds.find(
    (slot): slot is `desk-${number}` =>
      slot.startsWith('desk-') && !s.equipment.some((i) => i.slotId === slot),
  )
  const spec = equipment[type]
  const personal = type === 'ergonomic' || type === 'dualMonitor'
  function buy() {
    let installation: Installation
    if (type === 'ergonomic' || type === 'dualMonitor') {
      if (!desk || !employeeId) return
      installation = { type, slotId: desk, employeeId }
    } else if (type === 'coffeeBar') installation = { type, slotId: owned.length ? 'coffee-2' : 'coffee-1' }
    else installation = { type, slotId: type } as Installation
    if (dispatch({ type: 'buyEquipment', floorId: 1, installation })) notify('已添購' + spec.name)
  }
  const full = 'limit' in spec && owned.length >= spec.limit
  return (
    <article>
      <div className="row">
        <strong>{spec.name}</strong>
        {owned.length ? '已購置 × ' + owned.length : money(spec.cost)}
      </div>
      <p>
        {benefits[type]} ・ 每月維護 {money(spec.maintenance)}
      </p>
      {owned.map(
        (i) =>
          'employeeId' in i && (
            <div className="row" key={i.id}>
              使用人
              <select
                aria-label="工作站使用人"
                value={i.employeeId}
                onChange={(e) =>
                  dispatch({ type: 'assignWorkstation', equipmentId: i.id, employeeId: e.target.value })
                }
              >
                {s.employees
                  .filter((e) => e.id === i.employeeId || free.includes(e))
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {person(e)}
                    </option>
                  ))}
              </select>
            </div>
          ),
      )}
      {!full && (
        <div className="row">
          {personal && employeeId ? (
            <select aria-label="指派工作站" value={employeeId} onChange={(e) => choose(e.target.value)}>
              {free.map((e) => (
                <option key={e.id} value={e.id}>
                  {person(e)}
                </option>
              ))}
            </select>
          ) : (
            <span />
          )}
          <button className="primary" disabled={personal && !employeeId} onClick={buy}>
            {personal && !employeeId ? '無可指派人員' : owned.length ? '添購 ' + money(spec.cost) : '購買'}
          </button>
        </div>
      )}
    </article>
  )
}
export function Equipment({ game: s }: { game: GameState }) {
  const cost = b.office.expansionCost
  const reserve = monthlyExpenses(s, true) * b.unlocks.level2.postExpansionReserveMonths
  return (
    <>
      <h3>一樓擴建 · {s.office.expanded ? '已完成' : '8 席增至 16 席'}</h3>
      {!s.office.expanded && (
        <>
          <p>
            月底結算時需有 8 位員工、聲譽達 55，且擴建後仍保有 3 個月營運資金。所需現金共{' '}
            {money(cost + reserve)}。
          </p>
          <button
            className="primary"
            disabled={!s.progression.expansionUnlocked || s.company.cash < cost + reserve}
            onClick={() => dispatch({ type: 'expandOffice', floorId: 1 }) && notify('一樓已擴建至 16 席')}
          >
            擴建辦公室 · {money(cost)}
          </button>
        </>
      )}
      <h3>辦公設備</h3>
      {(Object.keys(equipment) as EquipmentType[]).map((type) => (
        <Item game={s} type={type} key={type} />
      ))}
    </>
  )
}

const percent = (n: number) => Math.round(n * 100) + '%'
const effects = {
  ergonomic: '工作負荷造成的疲勞減少 ' + percent(1 - equipment.ergonomic.workloadFatigue),
  dualMonitor: '處理營運文件時效率提升 ' + percent(equipment.dualMonitor.documentBonus),
  coffeeBar: '全公司體力恢復速度提升 ' + percent(equipment.coffeeBar.recovery - 1),
  itSystem: '營運部文件處理效率提升 ' + percent(equipment.itSystem.operationBonus),
  meetingRoom: '業務部與再保部協作分保效率提升 ' + percent(equipment.meetingRoom.ceRiCollaborationBonus),
  claimRoom:
    '重大理賠效率提升 ' +
    percent(equipment.claimRoom.majorClaimBonus) +
    '，品質增加 ' +
    equipment.claimRoom.majorQuality +
    ' 點',
}

export function EquipmentDetail({
  game,
  item,
  close,
}: {
  game: GameState
  item: GameState['equipment'][number]
  close: () => void
}) {
  const count = game.equipment.filter((i) => i.type === item.type).length
  const spec = equipment[item.type]
  const owner = 'employeeId' in item && game.employees.find((e) => e.id === item.employeeId)
  return (
    <section className="prop-detail" aria-label="設備詳情">
      <div className="row">
        <strong>
          {spec.name} × {count}
        </strong>
        <button aria-label="關閉設備詳情" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <small>每月維護合計 {money(spec.maintenance * count)}</small>
      <p>
        {owner && person(owner) + ' · '}
        {effects[item.type]}
      </p>
    </section>
  )
}
