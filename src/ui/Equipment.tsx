import { X } from 'lucide-react'
import { useState } from 'react'
import { balance as b } from '../data/balance'
import { decor, floors, type DecorId } from '../data/office'
import type { EquipmentType, GameState, Installation } from '../engine/types'
import { tr, equipment, money, person } from '../i18n'
import { brokerage, dispatch } from '../state/gameStore'
import { notify, useUI } from '../state/uiStore'

const benefits = () => ({
  ergonomic: tr('降低工作疲勞'),
  dualMonitor: tr('提升文件處理效率'),
  coffeeBar: tr('加快體力恢復'),
  itSystem: tr('提升營運效率'),
  meetingRoom: tr('強化業務與再保協作'),
  claimRoom: tr('提升重大理賠處理品質'),
})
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
    if (dispatch({ type: 'buyEquipment', floorId: 1, installation }))
      notify(() => tr('已添購') + tr(spec.name))
  }
  const full = 'limit' in spec && owned.length >= spec.limit
  return (
    <article>
      <div className="row">
        <strong>{tr(spec.name)}</strong>
        {owned.length ? tr('已購置 ×') + ' ' + owned.length : money(spec.cost)}
      </div>
      <p>
        {benefits()[type]} {tr('・ 每月維護')} {money(spec.maintenance)}
      </p>
      {owned.map(
        (i) =>
          'employeeId' in i && (
            <div className="row" key={i.id}>
              {tr('使用人')}
              <select
                aria-label={tr('工作站使用人')}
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
            <select aria-label={tr('指派工作站')} value={employeeId} onChange={(e) => choose(e.target.value)}>
              {free.map((e) => (
                <option key={e.id} value={e.id}>
                  {person(e)}
                </option>
              ))}
            </select>
          ) : (
            <span />
          )}
          <button className="primary" disabled={personal && (!employeeId || !desk)} onClick={buy}>
            {personal && !desk
              ? tr('工作站已滿')
              : personal && !employeeId
                ? tr('無可指派人員')
                : owned.length
                  ? tr('添購') + ' ' + money(spec.cost)
                  : tr('購買')}
          </button>
        </div>
      )}
    </article>
  )
}
export function Equipment({ game: s }: { game: GameState }) {
  const { activeFloor, officeTab } = useUI()
  const labels = { equipment: tr('功能性設備'), decor: tr('外觀裝潢家具'), expand: tr('樓層擴建') }
  return (
    <>
      <div className="tabs">
        {Object.entries(labels).map(([id, label]) => (
          <button
            key={id}
            aria-pressed={officeTab === id}
            onClick={() => useUI.setState({ officeTab: id as keyof typeof labels })}
          >
            {label}
          </button>
        ))}
      </div>
      {officeTab === 'equipment' && (
        <>
          <p>
            {tr('共用設備設於 1F，工作站隨同仁移動。效率加成上限')}{' '}
            {percent(b.equipmentLimits.efficiencyBonus)}
            {tr('，品質加成上限')} {b.equipmentLimits.qualityBonus} {tr('點，咖啡吧效果不疊加。')}
          </p>
          {(Object.keys(equipment) as EquipmentType[]).map((type) => (
            <Item game={s} type={type} key={type} />
          ))}
        </>
      )}
      {officeTab === 'decor' && (
        <>
          <h3>
            {activeFloor}F · {tr(floors[activeFloor].name)}
          </h3>
          <p>{tr('純外觀／不影響數值，每層各限購一件。')}</p>
          {(Object.keys(decor) as DecorId[]).map((id) => {
            const item = decor[id]
            const owned = s.office.decor.some((d) => d.floor === activeFloor && d.decorId === id)
            return (
              <article className="row" key={id}>
                <div>
                  <strong>{tr(item.name)}</strong>
                  <small>{money(item.cost)}</small>
                </div>
                <button
                  className={owned ? '' : 'primary'}
                  disabled={owned || s.company.cash < item.cost}
                  onClick={() =>
                    brokerage.purchaseDecor(id, activeFloor) &&
                    notify(() => tr('已於') + ' ' + activeFloor + tr('F 擺放') + tr(item.name))
                  }
                >
                  {owned ? tr('已擺放') : s.company.cash < item.cost ? tr('現金不足') : tr('購買')}
                </button>
              </article>
            )
          })}
        </>
      )}
      {officeTab === 'expand' &&
        ([2, 3, 4] as const).map((floor) => {
          const { name, rent, cost, cap } = floors[floor]
          const open = s.office.unlockedFloors.includes(floor)
          const ready = floor === s.office.unlockedFloors.length + 1
          return (
            <article key={floor}>
              <strong>
                {floor}F · {tr(name)}
              </strong>
              <p>
                {tr('擴建費')} {money(cost)} {tr('· 月租')} {money(rent)}
              </p>
              <div className="row">
                {tr('公司人數上限')} {cap} {tr('人')}
                <button
                  className={open ? '' : 'primary'}
                  disabled={!ready || s.company.cash < cost}
                  onClick={() => {
                    if (!brokerage.expandFloor(floor)) return
                    useUI.setState({ activeFloor: floor })
                    notify(() => tr('已擴建至') + ' ' + floor + 'F')
                  }}
                >
                  {open
                    ? tr('已開放')
                    : !ready
                      ? tr('請先擴建') + ' ' + (floor - 1) + 'F'
                      : s.company.cash < cost
                        ? tr('現金不足')
                        : tr('擴建') + ' ' + floor + 'F'}
                </button>
              </div>
            </article>
          )
        })}
    </>
  )
}

const percent = (n: number) => Math.round(n * 100) + '%'
const effects = () => ({
  ergonomic: tr('工作負荷造成的疲勞減少') + ' ' + percent(1 - equipment.ergonomic.workloadFatigue),
  dualMonitor: tr('處理營運文件時效率提升') + ' ' + percent(equipment.dualMonitor.documentBonus),
  coffeeBar: tr('全公司體力恢復速度提升') + ' ' + percent(equipment.coffeeBar.recovery - 1),
  itSystem: tr('營運部文件處理效率提升') + ' ' + percent(equipment.itSystem.operationBonus),
  meetingRoom:
    tr('業務部與再保部協作分保效率提升') + ' ' + percent(equipment.meetingRoom.ceRiCollaborationBonus),
  claimRoom:
    tr('重大理賠效率提升') +
    ' ' +
    percent(equipment.claimRoom.majorClaimBonus) +
    tr('，品質增加') +
    ' ' +
    equipment.claimRoom.majorQuality +
    ' ' +
    tr('點'),
})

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
    <section className="prop-detail" aria-label={tr('設備詳情')}>
      <div className="row">
        <strong>
          {tr(spec.name)} × {count}
        </strong>
        <button aria-label={tr('關閉設備詳情')} onClick={close}>
          <X size={18} />
        </button>
      </div>
      <small>
        {tr('每月維護合計')} {money(spec.maintenance * count)}
      </small>
      <p>
        {owner && person(owner) + ' · '}
        {effects()[item.type]}
      </p>
    </section>
  )
}
