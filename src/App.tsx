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
import { useGame, dispatch, run, start } from './state/gameStore'
import { useUI, navigate } from './state/uiStore'
import { date, money, titles } from './i18n/zh-TW'
import { createInitialState } from './engine/simulation'
import { monthlyExpenses } from './engine/economy/payroll'
import { profitSince } from './engine/economy/ledger'
import { Panel } from './ui/Panel'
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
  const { game: s, revision, status } = useGame()
  const [fresh, reset] = useState(useUI.getState().newCompany)
  const [name, rename] = useState('風險帝國')
  const resume = !!revision && !fresh
  const preview = fresh ? createInitialState(1) : s
  return (
    <section role="dialog" aria-modal="true" aria-labelledby="title" className="welcome">
      <div className="identity">
        <Crest />
        <h1 id="title">風險帝國</h1>
      </div>
      <div className="eyebrow">保險經紀公司經營模擬</div>
      <div className="divider">
        <i />
      </div>
      {status === '讀取失敗' ? (
        <>
          <p>無法開啟存檔。請關閉其他遊戲分頁，確認瀏覽器允許儲存資料後再試。</p>
          <button onClick={() => location.reload()}>重新載入</button>
        </>
      ) : status === '讀取中' ? (
        <p>正在讀取存檔…</p>
      ) : (
        <form
          onSubmit={(ev) => {
            ev.preventDefault()
            if (resume) start()
            else if (!revision || confirm('成立新公司會取代目前的存檔，確定繼續嗎？')) start(name)
          }}
        >
          {resume ? (
            <>
              <small>{date(s.gameDay)}</small>
              <h2>{s.company.name}</h2>
            </>
          ) : (
            <label>
              公司名稱
              <input
                value={name}
                maxLength={24}
                onChange={(e) => rename(e.target.value.replace(/\u2014/g, ''))}
              />
            </label>
          )}
          <dl>
            <div>
              <dt>
                <Landmark />
                {resume ? '持有現金' : '創業資金'}
              </dt>
              <dd>{money(preview.company.cash)}</dd>
            </div>
            <div>
              <dt>
                <ChartNoAxesCombined />
                每月固定支出
              </dt>
              <dd>{money(monthlyExpenses(preview))}</dd>
            </div>
            <div>
              <dt>
                <UsersRound />
                團隊成員
              </dt>
              <dd>{preview.employees.length} 人</dd>
            </div>
            <div>
              <dt>
                <BriefcaseBusiness />
                往來客戶
              </dt>
              <dd>{preview.clients.filter((c) => c.status === 'active').length} 家</dd>
            </div>
          </dl>
          <button className="primary launch">
            {resume ? '繼續經營' : '開始經營'}
            <ArrowRight size={20} />
          </button>
          {!!revision && (
            <button className="quiet" type="button" onClick={() => reset(!fresh)}>
              {resume ? '成立新公司' : '返回原有存檔'}
            </button>
          )}
        </form>
      )}
    </section>
  )
}
const nav = [
  ['office', '總部', Building2],
  ['staff', '人才', UsersRound],
  ['clients', '客戶', BriefcaseBusiness],
  ['departments', '部門', Network],
  ['events', '事件', ScrollText],
  ['finance', '財務', ChartNoAxesCombined],
  ['settings', '設定', Settings2],
] as const
function Shell() {
  const { game: s, status } = useGame()
  const { panel, activeFloor } = useUI()
  const level = evaluateCompanyLevel(s)
  const pending = s.events.pending
  const net = profitSince(s, cutoff(s))
  return (
    <>
      <header className="hud">
        <div className="brand">
          <Crest />
          <strong>{s.company.name}</strong>
        </div>
        <button
          className="level"
          onClick={() => navigate('finance')}
          aria-label={'公司等級 Lv.' + level.level + ' ' + level.name}
        >
          Lv.{level.level}
          <span>{level.name}</span>
        </button>
        <div className="date">
          <CalendarDays />
          {date(s.gameDay)}
        </div>
        <div className="metrics">
          <div>
            <small>現金</small>
            {money(s.company.cash)}
          </div>
          <div>
            <small>本月損益</small>
            <span className={net < 0 ? 'loss' : 'gain'}>
              {net > 0 ? '+' : ''}
              {net.toLocaleString('zh-TW')}
            </span>
          </div>
          <div>
            <small>
              <Award />
              聲譽
            </small>
            {s.company.reputation}
          </div>
          <div>
            <small>
              <UsersRound />
              人力
            </small>
            {s.employees.length} / {s.office.headcountCap}
          </div>
        </div>
        <div className="speed">
          {([0, 1, 3] as const).map((speed) => (
            <button
              key={speed}
              aria-pressed={speed === s.speed}
              disabled={s.company.status === 'bankrupt'}
              onClick={() => dispatch({ type: 'setSpeed', speed })}
            >
              {!speed ? (
                <>
                  <Pause />
                  暫停
                </>
              ) : (
                <>
                  {speed === 1 ? <Play /> : <FastForward />}
                  {speed} 倍
                </>
              )}
            </button>
          ))}
        </div>
        <button
          className="bell"
          aria-label={'待決事件 ' + pending.length}
          onClick={() =>
            pending[0] ? useUI.setState({ decision: pending[0].eventInstanceId }) : navigate('events')
          }
        >
          <Bell />
          {!!pending.length && <b>{pending.length}</b>}
        </button>
      </header>
      <nav>
        {nav.map(([key, label, Icon]) => (
          <button
            key={key}
            aria-label={titles[key]}
            aria-current={panel === key ? 'page' : undefined}
            onClick={() => navigate(panel === key ? 'office' : key)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </nav>
      <div className="floors" role="group" aria-label="切換樓層">
        {([1, 2, 3, 4] as const).map((floor) => {
          const open = s.office.unlockedFloors.includes(floor)
          return (
            <button
              key={floor}
              aria-pressed={activeFloor === floor}
              aria-label={floor + 'F ' + floors[floor].name + (open ? '' : ' 尚未開放')}
              onClick={() => {
                if (!open) return navigate('departments', null, null, true, 'expand')
                navigate()
                useUI.setState({ activeFloor: floor })
              }}
            >
              {floor}F{!open && <LockKeyhole />}
              {activeFloor === floor && <span>{floors[floor].name}</span>}
            </button>
          )
        })}
      </div>
      <button className="furnish" onClick={() => navigate('departments', null, null, true)}>
        <Armchair />
        設備與擴建
      </button>
      <footer>
        <span>
          <MousePointer2 />
          點選同仁、部門或設備查看詳情
        </span>
        <span>{status}</span>
      </footer>
      {(s.company.status !== 'operating' || status === '讀取失敗') && (
        <div className="warning">
          {status === '讀取失敗'
            ? '存檔連線中斷，請重新載入'
            : s.company.status === 'crisis'
              ? '現金不足，請留意資金周轉'
              : '公司已破產，請至設定重新開始'}
        </div>
      )}
      <Panel />
    </>
  )
}
const times = ['auto', 'morning', 'afternoon', 'night'] as const
const lightNames = { morning: '清晨', afternoon: '午後', night: '夜間' }

export default function App() {
  const office = useRef<ComponentRef<typeof OfficeCanvas>>(null)
  const [time, setTime] = useState<(typeof times)[number]>(() => {
    const initial = new URLSearchParams(location.search).get('timeOfDay')
    return times.find((t) => t === initial) ?? 'auto'
  })
  const {
    activeFloor,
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
  useEffect(run, [])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !decision && !welcome) navigate()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [decision, welcome])
  return (
    <main
      className={
        (welcome ? 'intro ' : '') +
        (reducedMotion ? 'still ' : '') +
        (panel !== 'office' || selectedEmployeeId || selectedDepartment ? 'open' : '')
      }
    >
      <div className="scene" inert={welcome}>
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
          selectedDepartment={selectedDepartment}
          selectEmployee={(id) => navigate('office', id)}
          selectDepartment={(d) => navigate('office', null, d)}
        />
        {!welcome && (
          <>
            <button
              className="daylight"
              data-mode={mode}
              onClick={() => setTime(times[(times.indexOf(time) + 1) % times.length]!)}
            >
              <Light size={18} />
              {time === 'auto' && '自動 · '}
              {lightNames[mode]}
            </button>
            <button
              className="recenter"
              aria-label="一鍵置中"
              title="一鍵置中"
              onClick={() => office.current?.recenter()}
            >
              <LocateFixed size={21} />
            </button>
            {furniture && (
              <section className="prop-detail" aria-label="家具詳情">
                <div className="row">
                  <strong>
                    {activeFloor}F · {decor[furniture.decorId].name}
                  </strong>
                  <button aria-label="關閉家具詳情" onClick={() => useUI.setState({ propId: null })}>
                    <X size={18} />
                  </button>
                </div>
                <p>純外觀／不影響數值</p>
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
            一樓　營運總部
          </div>
          <Welcome />
        </>
      ) : (
        <Shell />
      )}
      {event && !welcome && <Decision key={event.eventInstanceId} event={event} game={game} />}
      {toast && !event && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  )
}
