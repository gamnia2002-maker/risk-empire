import { useState } from 'react'
import { Grid2X2, RotateCw } from 'lucide-react'
import { decor } from '../data/office'
import { previewSellEquipment } from '../engine/economy/survival'
import { validatePlacement } from '../engine/office/placement'
import type { Rotation } from '../engine/types'
import { departmentIds, equipment, money, tr } from '../i18n'
import { placementErrors } from '../i18n/zh-TW'
import { dispatch, useGame } from '../state/gameStore'
import { notify, useUI, type LayoutDraft } from '../state/uiStore'

const catalog = { ...decor, ...equipment }

export function OfficeTools() {
  const { departmentFocus, layoutDraft, activeFloor } = useUI()
  return (
    <>
      <div className="office-tools">
        {!layoutDraft && (
          <div role="group" aria-label={tr('部門篩選')} data-testid="dept-focus-bar">
            {[null, ...departmentIds].map((d) => (
              <button
                key={d ?? 'all'}
                aria-pressed={departmentFocus === d}
                onClick={() => useUI.setState({ departmentFocus: d })}
              >
                {d === 'Operation' ? 'Ops' : (d ?? tr('全部'))}
              </button>
            ))}
          </div>
        )}
        <button
          data-testid="layout-mode-toggle"
          aria-pressed={!!layoutDraft}
          onClick={() => useUI.setState({ layoutDraft: layoutDraft ? null : {}, locate: null })}
        >
          <Grid2X2 size={16} />
          {tr(layoutDraft ? '結束佈置' : '佈置模式')}
        </button>
      </div>
      {layoutDraft && <LayoutEditor key={activeFloor} draft={layoutDraft} />}
    </>
  )
}

function LayoutEditor({ draft }: { draft: LayoutDraft }) {
  const game = useGame((s) => s.game)
  const floor = useUI((s) => s.activeFloor)
  const items = game.office.placedItems.filter((i) => i.floor === floor)
  const item = items.find((i) => i.id === draft.itemId)
  const [selling, setSelling] = useState(false)
  const { tile } = draft
  const rotation = draft.rotation ?? item?.rotation ?? 0
  const result = item && tile && validatePlacement(game, { ...tile, floor, ignoreItemId: item.id })
  const error = result && !result.ok ? tr(placementErrors[result.code]) : ''
  const update = (layoutDraft: LayoutDraft) => {
    setSelling(false)
    useUI.setState({ layoutDraft })
  }
  function confirm() {
    if (!item || !tile || !result?.ok) return
    const itemId = item.id
    if (!dispatch({ type: 'moveOfficeItem', itemId, floor, ...tile })) return
    if (rotation !== item.rotation && !dispatch({ type: 'rotateOfficeItem', itemId, rotation })) return
    update({ itemId })
    notify(() => tr('已完成佈置。'))
  }
  return (
    <section className="layout-editor" aria-label={tr('佈置模式')}>
      {!items.length ? (
        tr('本樓層尚無物件，請先購買設備或家具。')
      ) : (
        <>
          <select
            aria-label={tr('選物件')}
            data-testid="layout-item"
            value={item?.id ?? ''}
            onChange={(e) => update({ itemId: e.target.value })}
          >
            <option value="">{tr('選物件')}</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {tr(catalog[i.itemType].name)} · {i.x},{i.y} · {i.rotation}°
              </option>
            ))}
          </select>
          <div className="layout-actions">
            {!selling && (
              <button
                data-testid="layout-rotate-btn"
                disabled={!item}
                aria-label={tr('旋轉')}
                onClick={() => update({ ...draft, rotation: ((rotation + 90) % 360) as Rotation })}
              >
                <RotateCw size={16} />
                {rotation}°
              </button>
            )}
            {item?.kind === 'equipment' && (
              <button
                data-testid="layout-sell-btn"
                onClick={() => {
                  if (!selling) return setSelling(true)
                  if (dispatch({ type: 'sellEquipment', equipmentId: item.refId })) update({})
                }}
              >
                {tr(selling ? '確認出售' : '出售')} {money(previewSellEquipment(game, item.refId).salvage)}
              </button>
            )}
            {selling ? (
              <button onClick={() => setSelling(false)}>{tr('取消出售')}</button>
            ) : (
              <button
                className="primary"
                data-testid="layout-confirm-btn"
                disabled={!result?.ok}
                onClick={confirm}
              >
                {tr('確認')}
              </button>
            )}
          </div>
          <small role="status" className={error ? 'invalid' : ''}>
            {tile && `(${tile.x}, ${tile.y}) · `}
            {error || [tr('選物件'), tr('點格位'), tr('確認')].join(' → ')}
          </small>
        </>
      )}
    </section>
  )
}
