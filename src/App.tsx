import { balance } from './data/balance'

const { initial } = balance
const currency = (value: number) => 'NT$ ' + value.toLocaleString('zh-TW')

export default function App() {
  return (
    <main>
      <header>
        <svg width="56" height="64" viewBox="0 0 56 64" aria-hidden="true">
          <path fill="#ebc897" d="M2 15 28 1l26 14-26 14z" />
          <path fill="#bc8d59" d="M2 20l24 13v29L2 49z" />
          <path fill="#f6ddba" d="M30 33l24-13v29L30 62z" />
          <path stroke="#10263b" strokeWidth="3" fill="none" d="m1 29 27 15 27-15M1 40l27 15 27-15" />
        </svg>
        <div><span lang="en">RISK EMPIRE</span><h1>風險帝國</h1></div>
      </header>
      <h2>保經公司開局概況</h2>
      <dl>
        <div><dt>創業資金</dt><dd>{currency(initial.cash)}</dd></div>
        <div><dt>每月固定支出</dt><dd>{currency(initial.fixedMonthlyExpenses)}</dd></div>
        <div><dt>初始團隊</dt><dd>{initial.employees.length} 人</dd></div>
        <div><dt>既有客戶</dt><dd>{initial.clients.length} 家</dd></div>
      </dl>
      <footer>v0.1 開發預覽 · 尚未開放遊玩</footer>
    </main>
  )
}
