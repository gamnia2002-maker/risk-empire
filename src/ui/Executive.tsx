import { LockKeyhole, Medal } from 'lucide-react'
import { achievements } from '../data/achievements'
import { getYearToDateReview } from '../engine/economy/review'
import type { GameState, AnnualReviewSnapshot } from '../engine/types'
import { copy, date, money, locale, tr } from '../i18n'

function Report({ review: r }: { review: AnnualReviewSnapshot }) {
  const rate = (value: number) => (100 * value).toFixed(1) + '%'
  const rows = [
    [copy('營業收入', 'Revenue'), money(r.revenue)],
    [copy('營業淨利', 'Net profit'), money(r.netProfit)],
    [copy('成交率', 'Conversion'), rate(r.conversionRate)],
    [copy('續保率', 'Renewal'), rate(r.renewalRate)],
    [tr('聲譽'), r.reputation ?? copy('無紀錄', 'Unavailable')],
    [tr('往來客戶'), r.activeClients],
  ] as const
  return (
    <dl className="review">
      {rows.map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
export function Executive({ game }: { game: GameState }) {
  const current = getYearToDateReview(game)
  const badges = Object.entries(achievements)
  return (
    <>
      <h3>
        {copy('本年度至今', 'Year to date')} · {copy('第 ' + current.year + ' 年', 'Year ' + current.year)}
      </h3>
      <Report review={current} />
      <h3>{copy('歷年經營報告', 'Annual reviews')}</h3>
      {!game.annualReviews.length && (
        <p>
          {copy(
            '第一年結束後，這裡會保留每年的經營成果。',
            'Your first report will appear at the end of year 1.',
          )}
        </p>
      )}
      {game.annualReviews
        .slice()
        .reverse()
        .map((r) => (
          <details key={r.year}>
            <summary>
              {copy('第 ' + r.year + ' 年', 'Year ' + r.year)} ·{' '}
              {r.netProfit > 0
                ? copy('獲利', 'Profit')
                : r.netProfit < 0
                  ? copy('虧損', 'Loss')
                  : copy('損益兩平', 'Break-even')}{' '}
              {money(Math.abs(r.netProfit))}
            </summary>
            <Report review={r} />
          </details>
        ))}
      <h3>
        {copy('成就', 'Achievements')} · {game.achievements.length} / {badges.length}
      </h3>
      {badges.map(([id, badge]) => {
        const award = game.achievements.find((a) => a.id === id)
        const { title, description } = badge[locale()]
        return (
          <article className="badge" key={id} data-unlocked={!!award}>
            {award ? <Medal /> : <LockKeyhole size={19} />}
            <div>
              <strong>{title}</strong>
              <small>
                {award
                  ? copy('已解鎖', 'Unlocked') + ' · ' + date(award.unlockedDay)
                  : copy('尚未解鎖', 'Locked') + ' · ' + description}
              </small>
            </div>
          </article>
        )
      })}
    </>
  )
}
