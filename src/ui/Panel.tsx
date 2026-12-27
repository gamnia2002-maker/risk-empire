import { saveLabels } from '../i18n/zh-TW'
import { Executive } from './Executive'
import { Language } from './Guide'
import { useRef } from 'react'
import { X, ArrowLeft } from 'lucide-react'
import { dispatch, download, restore, save, useGame } from '../state/gameStore'
import { navigate, useUI } from '../state/uiStore'
import { tr, copy, departmentIds, departments, person, titles } from '../i18n'
import { Inspector, Staff, Workload } from './People'
import { CeoName, Clients, Finance } from './Business'
import { Equipment } from './Equipment'
import { Events } from './Events'

export function ImportSave() {
  const input = useRef<HTMLInputElement>(null)
  const busy = useGame((s) => s.busy)
  return (
    <>
      <input
        ref={input}
        hidden
        type="file"
        accept=".json,application/json"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void restore(file)
          e.target.value = ''
        }}
      />
      <button disabled={busy} onClick={() => input.current?.click()}>
        {tr('匯入存檔')}
      </button>
    </>
  )
}

export function NewCompany({ primary = false }: { primary?: boolean }) {
  const busy = useGame((s) => s.busy)
  return (
    <button
      className={primary ? 'primary' : 'danger'}
      disabled={busy}
      onClick={() => {
        navigate()
        useUI.setState({ welcome: true, newCompany: true })
      }}
    >
      {primary ? copy('成立新公司', 'Start New Company') : tr('成立新公司')}
    </button>
  )
}

function Settings() {
  const { game, revision, status, busy } = useGame()
  const reduced = useUI((s) => s.reducedMotion)
  return (
    <div className="settings">
      <h3>{tr('遊戲進度')}</h3>
      <p>
        {tr(saveLabels[status])} {tr('・ 第')} {revision} {tr('版')}
      </p>
      <p>{tr('每 30 秒自動儲存在這台裝置上。')}</p>
      <button disabled={busy} className="primary" onClick={() => void save(true)}>
        {tr('手動存檔')}
      </button>
      <button disabled={busy} onClick={download}>
        {tr('匯出存檔')}
      </button>
      <ImportSave />
      <CeoName name={game.company.ceoName} />
      <h3>{tr('顯示設定')}</h3>
      <Language />
      <button
        onClick={() => {
          navigate()
          useUI.setState({ tour: 0, toast: null })
        }}
      >
        {copy('重播新手導覽', 'Replay tutorial')}
      </button>
      <label className="row">
        {tr('減少動態效果')}
        <input
          type="checkbox"
          checked={reduced}
          onChange={(e) => {
            dispatch({ type: 'setReducedMotion', enabled: e.target.checked })
          }}
        />
      </label>
      <h3>{tr('重新開始')}</h3>
      <NewCompany />
    </div>
  )
}
export function Panel() {
  const { panel, selectedEmployeeId, selectedDepartment: d, equipment } = useUI()
  const game = useGame((s) => s.game)
  const e = game.employees.find((x) => x.id === selectedEmployeeId)
  const inspect = !!(e || d)
  if (!inspect && panel === 'office') return null
  const pages = {
    office: null,
    executive: <Executive game={game} />,
    staff: <Staff game={game} />,
    clients: <Clients game={game} />,
    finance: <Finance game={game} />,
    settings: <Settings />,
    events: <Events game={game} />,
    departments: equipment ? (
      <Equipment game={game} />
    ) : (
      <>
        {departmentIds.map((x) => (
          <Workload key={x} game={game} dept={x} />
        ))}
      </>
    ),
  }
  return (
    <aside key={panel + selectedEmployeeId + d + equipment} className={inspect ? 'inspect' : ''}>
      <header>
        {inspect && (
          <button aria-label={tr('返回列表')} onClick={() => navigate(e ? 'staff' : 'departments')}>
            <ArrowLeft />
          </button>
        )}
        <h2>{e ? person(e) : d ? tr(departments[d]) : tr(titles[equipment ? 'equipment' : panel])}</h2>
        <button aria-label={tr('關閉')} onClick={() => navigate()}>
          <X />
        </button>
      </header>
      <div className="content">
        {panel === 'departments' && (
          <div className="tabs">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                aria-pressed={v === equipment}
                onClick={() => navigate('departments', null, null, v)}
              >
                {v ? tr('設備與擴建') : tr('部門與積案')}
              </button>
            ))}
          </div>
        )}
        {e ? (
          <Inspector employee={e} game={game} />
        ) : d ? (
          <Workload game={game} dept={d} detail />
        ) : (
          pages[panel]
        )}
      </div>
    </aside>
  )
}
