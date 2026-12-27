import { OfficeTools } from './ui/LayoutEditor'
import { OfficePulse } from './ui/OfficePulse'
import { crisisLabels, saveLabels, saveErrors } from './i18n/zh-TW'
import { Language, Guide } from './ui/Guide'
import type { Difficulty } from './engine/types'
import { useEffect, useState, useRef, type ComponentRef } from 'react'
import {
  X,
  Sunrise,
  Sun,
  Moon,
  LocateFixed,
  ArrowRight,
  Building2,
  UsersRound,
  BriefcaseBusiness,
  Network,
  ScrollText,
  ChartNoAxesCombined,
  Settings2,
  Bell,
  LockKeyhole,
  Pause,
  Play,
  FastForward,
  Armchair,
  CalendarDays,
  Landmark,
  Award,
  MousePointer2,
} from 'lucide-react'
import { evaluateCompanyLevel } from './engine/employees/career'
import { floors, decor } from './data/office'
import { weeklyLight, type Daylight } from './renderer/daylight'
import { EquipmentDetail } from './ui/Equipment'
import { OfficeCanvas } from './renderer/OfficeCanvas'
import { useGame, dispatch, run, start, startNewGame } from './state/gameStore'
import { useUI, navigate } from './state/uiStore'
import { tr, copy, useLocale, company, date, days, money, titles } from './i18n'
import { createInitialState } from './engine/simulation'
import { monthlyExpenses } from './engine/economy/payroll'
import { profitSince } from './engine/economy/ledger'
import { computeCashRunwayDays, totalArrears } from './engine/economy/survival'
import { ImportSave, NewCompany, Panel } from './ui/Panel'
import { Decision } from './ui/Events'
import { cutoff } from './ui/Business'

function Crest() {
  return (
    <svg viewBox="0 0 52 56" className="crest" aria-hidden="true">
      <path
        fill="currentColor"
        d="M25 1 6 11v30l5 3V14l5-3v36l6 3V8l3-2zm3 0v49l6-3V11l6 3v30l5-3V11zM0 17v28l25 11v-4L4 42V15zm52 0-4-2v27l-20 10v4l24-11z"
      />
    </svg>
  )
}
function Welcome() {
  const { game: s, revision, status, lastSaveErrorKind } = useGame()
  const [fresh, reset] = useState(useUI.getState().newCompany)
  const [name, rename] = useState<string>()
  const [ceoName, setCeoName] = useState('')
  const [difficulty, choose] = useState<Difficulty>('standard')
  const modeName = (mode: Difficulty) =>
    mode === 'standard' ? copy('標準', 'Standard') : copy('挑戰', 'Challenge')
  const resume = !!revision && !fresh
  const preview = resume ? s : createInitialState(1, { difficulty })
  return (
    <section role="dialog" aria-modal="true" aria-labelledby="title" className="welcome">
      <div className="identity">
        <Language />
        <Crest />
        <h1 id="title">{tr('風險事務所')}</h1>
      </div>
      <div className="eyebrow">{tr('保險經紀公司經營模擬')}</div>
      <div className="divider">
        <i />
      </div>
      {status === 'loadFailed' ? (
        <>
          <p>{tr(saveErrors[lastSaveErrorKind ?? 'unknown'])}</p>
          <button onClick={() => location.reload()}>{tr('重新載入')}</button>
        </>
      ) : status === 'loading' ? (
        <p>{tr('正在讀取存檔…')}</p>
      ) : (
        <form
          onSubmit={(ev) => {
            ev.preventDefault()
            if (resume) start()
            else if (!revision || confirm(tr('成立新公司會取代目前的存檔，確定繼續嗎？')))
              startNewGame({ companyName: name ?? tr('風險事務所'), ceoName, difficulty })
          }}
        >
          {resume ? (
            <>
              <small>
                {date(s.gameDay)} · {modeName(s.company.difficulty)}
              </small>
              <h2>{company(s.company.name)}</h2>
            </>
          ) : (
            <>
              <label>
                {tr('公司名稱')}
                <input
                  value={name ?? tr('風險事務所')}
                  maxLength={24}
                  onChange={(e) => rename(e.target.value.replace(/\u2014/g, ''))}
                />
              </label>
              <label>
                {copy('CEO 姓名', 'CEO Name')}
                <input
                  value={ceoName}
                  placeholder={copy('自訂 CEO 名字（選填）', 'Custom CEO name (optional)')}
                  maxLength={32}
                  onChange={(e) => setCeoName(e.target.value.replace(/[^a-zA-Z .'-]/g, ''))}
                />
              </label>
            </>
          )}
          {!resume && (
            <div className="difficulty" role="group" aria-label={copy('難度', 'Difficulty')}>
              {(['standard', 'challenge'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={mode === difficulty}
                  onClick={() => choose(mode)}
                >
                  {modeName(mode)}
                </button>
              ))}
              <small>
                {difficulty === 'standard'
                  ? copy('完整創業資金，適合初次經營。', 'Full starting capital and regular deal odds.')
                  : copy(
                      '創業資金較少，成交率降低 2 個百分點。',
                      'Less capital and a 2-point drop in closing odds.',
                    )}
              </small>
            </div>
          )}
          <dl>
            <div>
              <dt>
                <Landmark />
                {resume ? tr('持有現金') : tr('創業資金')}
              </dt>
              <dd>{money(preview.company.cash)}</dd>
            </div>
            <div>
              <dt>
                <ChartNoAxesCombined />
                {tr('每月固定支出')}
              </dt>
              <dd>{money(monthlyExpenses(preview))}</dd>
            </div>
            <div>
              <dt>
                <UsersRound />
                {tr('團隊成員')}
              </dt>
              <dd>
                {preview.employees.length} {tr('人')}
              </dd>
            </div>
            <div>
              <dt>
                <BriefcaseBusiness />
                {tr('往來客戶')}
              </dt>
              <dd>
                {preview.clients.filter((c) => c.status === 'active').length} {tr('家')}
              </dd>
            </div>
          </dl>
          <button className="primary launch">
            {resume ? tr('繼續經營') : tr('開始經營')}
            <ArrowRight size={20} />
          </button>
          {!!revision && (
            <button className="quiet" type="button" onClick={() => reset(!fresh)}>
              {resume ? tr('成立新公司') : tr('返回原有存檔')}
            </button>
          )}
        </form>
      )}
    </section>
  )
}
const nav = () =>
  [
    ['office', tr('總部'), Building2],
    ['staff', tr('人才'), UsersRound],
    ['clients', tr('客戶'), BriefcaseBusiness],
    ['departments', tr('部門'), Network],
    ['events', tr('事件'), ScrollText],
    ['finance', tr('財務'), ChartNoAxesCombined],
    ['executive', copy('成就', 'Exec'), Award],
    ['settings', tr('設定'), Settings2],
  ] as const
function GameOver() {
  const game = useGame((s) => s.game)
  return (
    <div className="game-over">
      <section role="dialog" aria-modal="true" aria-labelledby="ending">
        <Crest />
        <h2 id="ending">{copy('經營結束', 'Game Over')}</h2>
        <p>{copy('最後一位員工已離職，公司宣告破產。', 'Your last employee has left. The company is bankrupt.')}</p>
        <strong>{company(game.company.name)} · {date(game.gameDay)}</strong>
        <dl>
          <div><dt>CEO</dt><dd>{game.company.ceoName}</dd></div>
          <div><dt>{tr('現金')}</dt><dd>{money(game.company.cash)}</dd></div>
          <div><dt>{tr('積欠薪資')}</dt><dd>{money(totalArrears(game))}</dd></div>
        </dl>
        <NewCompany primary />
        <ImportSave />
      </section>
    </div>
  )
}

function Shell() {
  const { game: s, status, lastSaveErrorKind } = useGame()
  const { panel, activeFloor, layoutDraft, propId, selectedEmployeeId, selectedDepartment, tour } = useUI()
  const level = evaluateCompanyLevel(s)
  const pending = s.events.pending
  const net = profitSince(s, cutoff(s))
  return (
    <>
      <header className="hud">
        <div className="brand">
          <Crest />
          <strong>{company(s.company.name)}</strong>
        </div>
        <button
          className="level" disabled={!!layoutDraft}
          onClick={() => navigate('finance')}
          aria-label={tr('公司等級 Lv.') + level.level + ' ' + tr(level.name)}
        >
          Lv.{level.level}
          <span>{tr(level.name)}</span>
        </button>
        <div className="date">
          <CalendarDays />
          {date(s.gameDay)}
        </div>
        <div className="metrics">
          <div>
            <small>{tr('現金')}</small>
            {money(s.company.cash)}
          </div>
          <div>
            <small>{tr('本月損益')}</small>
            <span className={net < 0 ? 'loss' : 'gain'}>
              {net > 0 ? '+' : ''}
              {net.toLocaleString('zh-TW')}
            </span>
          </div>
          <div className="runway">
            <small>{copy('現金跑道', 'Runway')}</small>
            {days(computeCashRunwayDays(s))}
          </div>
          <div>
            <small>
              <Award />
              {tr('聲譽')}
            </small>
            {s.company.reputation}
          </div>
          <div>
            <small>
              <UsersRound />
              {tr('人力')}
            </small>
            {s.employees.length} / {s.office.headcountCap}
          </div>
        </div>
        <div className="speed">
          {([0, 1, 3] as const).map((speed) => (
            <button
              key={speed}
              aria-pressed={speed === s.speed}
              disabled={!!layoutDraft || s.company.status === 'bankrupt'}
              onClick={() => dispatch({ type: 'setSpeed', speed })}
            >
              {!speed ? (
                <>
                  <Pause />
                  {tr('暫停')}
                </>
              ) : (
                <>
                  {speed === 1 ? <Play /> : <FastForward />}
                  {speed} {tr('倍')}
                </>
              )}
            </button>
          ))}
        </div>
        <Language />
        <button
          className="bell" disabled={!!layoutDraft}
          aria-label={tr('待決事件') + ' ' + pending.length}
          onClick={() =>
            pending[0] ? useUI.setState({ decision: pending[0].eventInstanceId }) : navigate('events')
          }
        >
          <Bell />
          {!!pending.length && <b>{pending.length}</b>}
        </button>
        {s.company.crisisStage !== 'normal' && (
          <button className="crisis" disabled={!!layoutDraft} onClick={() => navigate('finance')}>
            <strong>{tr(crisisLabels[s.company.crisisStage])}</strong>
            <span>{tr('積欠薪資')} {money(totalArrears(s))}</span>
            <ArrowRight size={16} />
          </button>
        )}
      </header>
      <nav inert={!!layoutDraft}>
        {nav().map(([key, label, Icon]) => (
          <button
            key={key}
            aria-label={tr(titles[key])}
            aria-current={panel === key ? 'page' : undefined}
            onClick={() => navigate(panel === key ? 'office' : key)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </nav>
      <div className="floors" role="group" aria-label={tr('切換樓層')}>
        {([1, 2, 3, 4] as const).map((floor) => {
          const open = s.office.unlockedFloors.includes(floor)
          return (
            <button
              key={floor}
              disabled={!!layoutDraft && !open}
              aria-pressed={activeFloor === floor}
              aria-label={floor + 'F ' + tr(floors[floor].name) + (open ? '' : ' ' + tr('尚未開放'))}
              onClick={() => {
                if (!open) return navigate('departments', null, null, true, 'expand')
                navigate()
                useUI.setState({ activeFloor: floor, layoutDraft: layoutDraft ? {} : null })
              }}
            >
              {floor}F{!open && <LockKeyhole />}
              {activeFloor === floor && <span>{tr(floors[floor].name)}</span>}
            </button>
          )
        })}
      </div>
      <button className="furnish" onClick={() => navigate('departments', null, null, true)}>
        <Armchair />
        {tr('設備與擴建')}
      </button>
      {tour === null && panel === 'office' && !propId && !selectedEmployeeId && !selectedDepartment && <OfficeTools />}
      <footer>
        <span>
          <MousePointer2 />
          {tr('點選同仁、部門或設備查看詳情')}
        </span>
        <span>{tr(saveLabels[status])}</span>
      </footer>
      {status === 'loadFailed' && (
        <div className="warning">{tr(saveErrors[lastSaveErrorKind ?? 'unknown'])}</div>
      )}
      <Panel />
    </>
  )
}
const times = ['auto', 'morning', 'afternoon', 'night'] as const
const lightNames = () => ({ morning: tr('清晨'), afternoon: tr('午後'), night: tr('夜間') })

export default function App() {
  useLocale()

  const office = useRef<ComponentRef<typeof OfficeCanvas>>(null)
  const [time, setTime] = useState<(typeof times)[number]>(() => {
    const initial = new URLSearchParams(location.search).get('timeOfDay')
    return times.find((t) => t === initial) ?? 'auto'
  })
  const {
    activeFloor, layoutDraft, departmentFocus, locate,
    tour,
    propId,
    welcome,
    toast,
    decision,
    selectedEmployeeId,
    selectedDepartment,
    reducedMotion,
    panel,
  } = useUI()
  const game = useGame((s) => s.game)
  const mode: Daylight = time === 'auto' ? weeklyLight(game.gameDay) : time
  const Light = { morning: Sunrise, afternoon: Sun, night: Moon }[mode]
  const prop = game.equipment.find((i) => i.id === propId)
  const furniture = game.office.decor.find((d) => d.floor === activeFloor && d.decorId === propId)
  const event = game.events.pending.find((e) => e.eventInstanceId === decision)
  const bankrupt = game.company.status === 'bankrupt'
  const playing = !welcome && !bankrupt
  const guiding =
    tour !== null &&
    playing &&
    !event &&
    panel === 'office' &&
    !selectedEmployeeId &&
    !selectedDepartment &&
    !propId
  useEffect(run, [])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !decision && playing) {
        if (useUI.getState().layoutDraft) useUI.setState({layoutDraft: null})
        else navigate()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [decision, playing])
  return (
    <main
      className={
        (welcome ? 'intro ' : '') + (layoutDraft ? 'editing ' : '') +
        (playing && game.company.crisisStage !== 'normal' ? 'distress ' : '') +
        (reducedMotion ? 'still ' : '') +
        (panel !== 'office' || selectedEmployeeId || selectedDepartment ? 'open' : '')
      }
    >
      <div className="scene" inert={!playing}>
        <OfficeCanvas
          ref={office}
          activeFloor={welcome ? 1 : activeFloor}
          mode={mode}
          selectEquipment={(id) => {
            if (id) navigate()
            useUI.setState({ propId: id })
          }}
          state={game}
          selectedEmployeeId={selectedEmployeeId}
          selectedDepartment={departmentFocus ?? selectedDepartment}
          layoutDraft={layoutDraft}
          locate={locate}
          onDraft={layoutDraft => useUI.setState({ layoutDraft })}
          selectEmployee={(id) => navigate('office', id)}
          selectDepartment={(d) => navigate('office', null, d)}
        />
        {playing && !layoutDraft && !guiding && !propId && !decision && !toast && panel === "office" && !selectedEmployeeId && !selectedDepartment && <OfficePulse game={game} />}
        {playing && !layoutDraft && (
          <>
            <button
              className="daylight"
              data-mode={mode}
              onClick={() => setTime(times[(times.indexOf(time) + 1) % times.length]!)}
            >
              <Light size={18} />
              {time === 'auto' && tr('自動 ·') + ' '}
              {lightNames()[mode]}
            </button>
            <button
              className="recenter"
              aria-label={tr('一鍵置中')}
              title={tr('一鍵置中')}
              onClick={() => office.current?.recenter()}
            >
              <LocateFixed size={21} />
            </button>
            {furniture && (
              <section className="prop-detail" aria-label={tr('家具詳情')}>
                <div className="row">
                  <strong>
                    {activeFloor}F · {tr(decor[furniture.decorId].name)}
                  </strong>
                  <button aria-label={tr('關閉家具詳情')} onClick={() => useUI.setState({ propId: null })}>
                    <X size={18} />
                  </button>
                </div>
                <p>{tr('純外觀／不影響數值')}</p>
              </section>
            )}
            {prop && (
              <EquipmentDetail game={game} item={prop} close={() => useUI.setState({ propId: null })} />
            )}
          </>
        )}
      </div>
      {welcome ? (
        <>
          <div className="caption">
            <Building2 />
            {tr('一樓 營運總部')}
          </div>
          <Welcome />
        </>
      ) : bankrupt ? (
        <GameOver />
      ) : (
        <Shell />
      )}
      {guiding && <Guide step={tour} />}
      {event && playing && <Decision key={event.eventInstanceId} event={event} game={game} />}
      {toast && (!event || !playing) && !guiding && (
        <div className="toast" role="status">
          {toast()}
        </div>
      )}
    </main>
  )
}
