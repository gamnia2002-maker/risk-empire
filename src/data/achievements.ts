function badge(category: string, icon: string, title: string, description: string, enTitle: string, enDescription: string) {
  return { category, icon, 'zh-TW': { title, description }, en: { title: enTitle, description: enDescription } }
}

export const achievements = {
  first_hitech: badge('clients', 'cpu', '科技新客', '持有半導體業客戶的有效保單。', 'High Tech', 'Hold an active semiconductor policy.'),
  major_claim_hero: badge('service', 'shield', '理賠英雄', '完成一件重大理賠案。', 'Claims Hero', 'Resolve a major claim.'),
  unlock_2f: badge('office', 'building', '專業服務中心', '開放總部二樓。', 'Service Centre', 'Open HQ floor 2.'),
  unlock_3f: badge('office', 'building', '理賠與再保中心', '開放總部三樓。', 'Claims and Reinsurance', 'Open HQ floor 3.'),
  unlock_4f: badge('office', 'building', '企業總部', '開放總部四樓。', 'Corporate HQ', 'Open HQ floor 4.'),
  lv5_broker: badge('company', 'crown', '頂尖經紀人', '公司等級達到五級。', 'Top Broker', 'Reach company level 5.'),
  annual_profit: badge('company', 'coins', '百萬獲利', '年度營業淨利達新臺幣一百萬元。', 'Million Club', 'Earn NT$1,000,000 in annual operating profit.'),
  mentorship_pioneer: badge('people', 'users', '薪火相傳', '同部門有一組師徒。', 'Mentorship Pioneer', 'Form a mentoring pair in one department.'),
  zero_backlog: badge('service', 'calendar', '日日清零', '連續九十天沒有逾期任務。', 'Clear Desk', 'Finish 90 consecutive days without overdue tasks.'),
  full_equipment: badge('office', 'monitor', '設備齊全', '備齊六種功能設備。', 'Fully Equipped', 'Own all six functional equipment types.'),
  task_force_win: badge('clients', 'trophy', '團隊出擊', '由至少兩人的專案小組取得新保單。', 'Team Win', 'Win a new policy with at least two task force members.'),
  renewal_fortress: badge('clients', 'castle', '續保堡壘', '累計至少五件續保決策，續保率達 85%。', 'Renewal Fortress', 'Renew at least 85% of policies across five or more decisions.'),
}
export type AchievementId = keyof typeof achievements
