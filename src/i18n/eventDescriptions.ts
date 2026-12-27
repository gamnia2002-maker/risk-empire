import type { EventTemplateId } from '../engine/types'
import { copy } from './index'

const descriptions: Record<EventTemplateId, [string, string]> = {
  firefighter_burnout_complaint: ['同仁長期代理其他案件，已感到不堪負荷。', 'An employee needs relief after repeated coverage assignments.'],
  resigned_client_reassignment: ['客戶的負責人已離職，請安排交接。', 'The account owner has left. Choose a successor.'],
  E01: [
    '新廠需要投保，專案預算能提高成交機會。',
    'A new plant needs coverage. A dedicated budget could improve your odds.',
  ],
  E02: ['客戶正在比較報價與服務內容。', 'The client is comparing prices and service packages.'],
  E03: ['評估設備風險需要額外技術支援。', 'The equipment assessment calls for technical expertise.'],
  E04: [
    '客戶希望提前取得保障，團隊得調整排程。',
    'The client wants cover early. Can your team fit in a rush job?',
  ],
  E05: [
    '額外工作可另訂顧問契約，並收取服務費。',
    'The additional work could earn a separate consulting fee.',
  ],
  E06: ['續保前，客戶收到更低的報價。', 'The client has a cheaper renewal offer.'],
  E07: ['新主管正在評估現有保險安排。', 'New management is reviewing existing coverage.'],
  E08: ['插隊處理會延誤其他業務案件。', 'Moving this request up will delay other sales cases.'],
  E09: ['客戶主動表達對團隊的肯定。', 'A loyal client has praised the team’s service.'],
  E10: ['目前的再保額度無法滿足需求。', 'Available capacity falls short of the requested limit.'],
  E11: ['再保人收到補件後才會繼續審核。', 'Underwriting is on hold until the missing documents arrive.'],
  E12: ['同業交流活動有助於拓展再保人脈。', 'An industry meeting could strengthen reinsurer relationships.'],
  E13: ['願意提供承保額度的再保人變少了。', 'Fewer reinsurers are offering capacity.'],
  E14: [
    '高價伺服器運送途中受損，客戶需要協助蒐證。',
    'High-value servers were damaged in transit. The client needs help documenting the loss.',
  ],
  E15: [
    '除了廠房損失，還需核對停工造成的收入損失。',
    'The claim includes both property damage and lost income.',
  ],
  E16: ['水面設備受損，事故原因尚待釐清。', 'Floating equipment is damaged. The cause is still unclear.'],
  E17: [
    '貨物已抵港，現場證據可能很快消失。',
    'The shipment has arrived. Evidence at the port may soon disappear.',
  ],
  E18: [
    '缺少必要文件，保險公司暫時無法審理。',
    'Missing records prevent the insurer from reviewing the claim.',
  ],
  E19: ['再保部積案增加，業務部擔心錯過期限。', 'Sales fears missed deadlines as reinsurance work piles up.'],
  E20: ['兩個部門給客戶的進度說明不一致。', 'The client received conflicting updates from two teams.'],
  E21: ['兩個部門都認為自己是成交關鍵。', 'Both teams claim credit for winning the account.'],
  E22: ['疲勞累積，繼續工作可能增加作業風險。', 'Fatigue is making mistakes more likely.'],
  E23: ['文件尚未齊全，原訂生效日迫近。', 'Coverage is due to start soon, but paperwork is incomplete.'],
  E24: ['表現優異的同仁希望薪資反映貢獻。', 'A top performer wants pay to reflect their contribution.'],
  E25: [
    '需釐清污染來源，才能協助客戶提出理賠證明。',
    'The client needs evidence of how contaminants entered the cleanroom.',
  ],
  E26: [
    '客戶需要證明貨物在哪一段運程受潮。',
    'The client needs to identify when moisture entered the shipment.',
  ],
  E27: ['颱風過後，需確認水下設備的受損範圍。', 'The client needs evidence of underwater storm damage.'],
  E28: [
    '各廠復工日期不同，營業中斷損失難以核對。',
    'Different restart dates complicate the interruption claim.',
  ],
  E29: [
    '客戶希望確認批單是否改變了承保範圍。',
    'The client wants to know if an endorsement changes coverage.',
  ],
  E30: [
    '原訂臨分額度不足，需重新安排承保。',
    'A shortfall in facultative capacity puts the placement at risk.',
  ],
  E31: [
    '新案成交後，小組成員對績效分配看法不同。',
    'The task force disagrees on how to share credit for the win.',
  ],
  E32: [
    '大型客戶正在比較其他保經公司的續保服務。',
    'A major client is comparing renewal services from other brokers.',
  ],
  E33: ['多份批單內容不同，營運部需要確認最終版本。', 'Operations must confirm which endorsement is final.'],
  E34: ['再保人希望取得最新的現場防災紀錄。', 'The reinsurer wants current site safety records.'],
  E35: ['客戶希望了解每項服務的收費依據。', 'The client wants to understand the fees for each service.'],
  E36: ['兩件訪廠工作排在同一天，人手不足。', 'Two site visits clash and there is only one team available.'],
  E37: ['資深同仁正在考慮其他公司的邀約。', 'A senior colleague is considering a competing offer.'],
  E38: [
    '主管希望調整排班，爭取同仁留下。',
    'The manager hopes a schedule change will help retain a colleague.',
  ],
  E39: [
    '核心主管收到高薪邀約，團隊需要接班安排。',
    'A department head has a competing offer. The team needs a continuity plan.',
  ],
  E40: ['同仁質疑年終獎金的評核方式是否公平。', 'Staff are questioning the fairness of bonus decisions.'],
  E41: ['文件在樓層間傳遞時遺失，增加作業風險。', 'Documents are going missing in transit between floors.'],
  E42: ['辦公室沒有空位，仍有客戶預約來訪。', 'Clients are due to visit and every seat is taken.'],
}
export const eventDescription = (id: EventTemplateId) => copy(...descriptions[id])
