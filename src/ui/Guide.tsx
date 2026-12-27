import { Languages } from 'lucide-react'
import { useLocale, setLocale, copy } from '../i18n'
import { finishTour } from '../state/gameStore'
import { useUI } from '../state/uiStore'

export function Language() {
  const { locale } = useLocale()
  return (
    <button
      className="language"
      type="button"
      aria-label={copy('切換至英文', 'Switch to Traditional Chinese')}
      onClick={() => setLocale(locale === 'en' ? 'zh-TW' : 'en')}
    >
      <Languages size={17} />
      {locale === 'en' ? 'TW' : 'EN'}
    </button>
  )
}

export function Guide({ step }: { step: number }) {
  const toast = useUI((s) => s.toast)
  const pages = [
    [
      copy('四大部門與 2.5D 辦公室', 'Four Departments & 2.5D Office'),
      copy(
        '用部門篩選列找出同仁，點選腳下的部門標籤查看積案。',
        'Use the department filter to find staff. Tap the badge at their feet to check the team’s workload.',
      ),
    ],
    [
      copy('人才長才與跨部門專業小組', 'Talent Specialties & Cross-Department Task Forces'),
      copy(
        '在人才頁指定專長，再到客戶策略，從至少兩個部門各選一人組隊。',
        'Set specialties in Staff. In Client strategy, pick one person from each of two or more departments.',
      ),
    ],
    [
      copy('重大理賠事件與保經現金流', 'Major Claims & Brokerage Cash Flow'),
      copy(
        '重大理賠會暫停時間。保險公司負責賠款，保經公司只負擔所選方案的服務成本。',
        'Major claims pause time. Insurers pay claims. Your brokerage covers the service costs of your chosen response.',
      ),
    ],
    [
      copy('多樓層擴建與六階職涯升遷', 'Multi-Floor Expansion & Six-Tier Career Ladder'),
      copy(
        '點選上鎖樓層查看擴建費與月租。同仁累積經驗後，可從助理逐階升至部門主管。',
        'Tap a locked floor to check costs and rent. Promote experienced staff through six ranks, from assistant to department head.',
      ),
    ],
  ] as const
  const [title, body] = pages[step]!
  return (
    <section className="guide" aria-labelledby="guide-title">
      <div className="row">
        <b>
          {copy('新手導覽', 'Office tour')} · {step + 1} / 4
        </b>
        <button onClick={finishTour}>{copy('略過', 'Skip')}</button>
      </div>
      <div aria-live="polite">
        <h3 id="guide-title">{title}</h3>
        <p>{body}</p>
      </div>
      {toast && <small role="status">{toast()}</small>}
      <div className="row">
        <button disabled={!step} onClick={() => useUI.setState({ tour: step - 1 })}>
          {copy('上一步', 'Back')}
        </button>
        <button
          className="primary"
          onClick={() => (step === 3 ? finishTour() : useUI.setState({ tour: step + 1 }))}
        >
          {step === 3 ? copy('完成', 'Done') : copy('下一步', 'Next')}
        </button>
      </div>
    </section>
  )
}
