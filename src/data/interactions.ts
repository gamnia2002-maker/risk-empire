export const INTERACTION_CATEGORIES = [
  'deal_talk', 'claim_huddle', 'ri_negotiation', 'coffee_chat',
  'overtime_support', 'cross_dept_sync', 'leader_coaching', 'newbie_cheer',
] as const
export type InteractionCategory = typeof INTERACTION_CATEGORIES[number]
export interface InteractionLine {
  id: string
  category: InteractionCategory
  zh: string
  en: string
}

const lines: Record<InteractionCategory, [string, string][]> = {
  deal_talk: [
    ['客戶最在意停工損失。', 'Downtime is their biggest concern.'],
    ['這份報價含運費嗎？', 'Does this quote cover freight?'],
    ['先問問新廠何時投產。', 'Ask when the new plant starts production.'],
    ['自負額有談的空間嗎？', 'Can we negotiate the deductible?'],
    ['兩個方案都帶去吧。', 'Let’s bring both proposals.'],
    ['簽好了！午餐我請。', 'They signed! Lunch is on me.'],
  ],
  claim_huddle: [
    ['現場照片收到了嗎？', 'Did the site photos come in?'],
    ['我來核對受損清單。', 'I’ll check the damage list.'],
    ['公證人下午到廠。', 'The adjuster will be there this afternoon.'],
    ['先幫客戶申請預付賠款。', 'Let’s request an advance for the client.'],
    ['這張發票好像重複了。', 'I think we have this invoice twice.'],
    ['賠款入帳了，通知客戶吧。', 'The payment cleared. Let’s call the client.'],
  ],
  ri_negotiation: [
    ['倫敦那邊開市了。', 'London is open for business.'],
    ['這一層還差一成。', 'We still need ten percent on this layer.'],
    ['再保人想看五年損失紀錄。', 'The reinsurer wants five years of loss history.'],
    ['風災限額能再提高嗎？', 'Can we raise the windstorm limit?'],
    ['對方願意多接一點。', 'They can take a little more.'],
    ['成了，額度全數到位！', 'That’s it. We have full capacity!'],
  ],
  coffee_chat: [
    ['今天的豆子有柑橘香。', 'These beans smell like citrus.'],
    ['要不要一起去買早餐？', 'Want to grab breakfast together?'],
    ['冰箱裡還有燕麥奶。', 'There’s oat milk in the fridge.'],
    ['誰在茶水間放了鳳梨酥？', 'Who left pineapple cakes in the kitchen?'],
    ['我的杯子又跑去哪了？', 'Where did my mug go this time?'],
    ['等雨小一點再走吧。', 'Let’s wait for the rain to ease up.'],
  ],
  overtime_support: [
    ['晚餐幫你留了一份。', 'I saved you some dinner.'],
    ['你先走，我來收尾。', 'Head home. I’ll finish up.'],
    ['最後兩頁我幫你看。', 'I’ll review the last two pages.'],
    ['起來走走，休息一下吧。', 'Let’s take a quick walk.'],
    ['末班車快到了，別錯過。', 'Don’t miss the last train.'],
    ['寄出去了，明天見！', 'Sent! See you tomorrow.'],
  ],
  cross_dept_sync: [
    ['業務剛更新了地址。', 'Sales just updated the address.'],
    ['麻煩營運再看一次保單。', 'Can Operations check the policy again?'],
    ['理賠那邊有新消息嗎？', 'Any news from Claims?'],
    ['再保條件已經確認了。', 'The reinsurance terms are confirmed.'],
    ['附件請用今天這一版。', 'Please use today’s attachment.'],
    ['續保會議一起參加吧。', 'Let’s join the renewal meeting together.'],
  ],
  leader_coaching: [
    ['換成你，會怎麼談？', 'How would you negotiate this?'],
    ['先聽客戶把話說完。', 'Give the client time to finish.'],
    ['這個風險你抓得很準。', 'Good catch on that risk.'],
    ['試著用一句話說明。', 'Try explaining it in one sentence.'],
    ['下一場會議由你主持。', 'You’ll lead the next meeting.'],
    ['我們一起回顧這次提案。', 'Let’s review how the pitch went.'],
  ],
  newbie_cheer: [
    ['歡迎加入！座位在這裡。', 'Welcome aboard! Here’s your desk.'],
    ['第一通電話很順利耶！', 'Your first call went so well!'],
    ['第一次出單，恭喜！', 'Congrats on your first policy!'],
    ['遇到不懂的縮寫就問我。', 'Ask me about any unfamiliar acronyms.'],
    ['午餐跟我們一起吃吧。', 'Come sit with us at lunch.'],
    ['慢慢來，我陪你核對。', 'Take your time. We’ll check it together.'],
  ],
}

export const INTERACTION_LINES: readonly InteractionLine[] = INTERACTION_CATEGORIES.flatMap(category =>
  lines[category].map(([zh, en], i) => ({ id: category + '_' + (i + 1), category, zh, en })))
