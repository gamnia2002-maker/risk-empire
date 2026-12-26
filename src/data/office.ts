export const floors = {
  1: { name: '創業總部樓層', cap: 8, cost: 0, rent: 0 },
  2: { name: '專業服務中心', cap: 16, cost: 600000, rent: 40000 },
  3: { name: '重大理賠與再保中心', cap: 32, cost: 1200000, rent: 75000 },
  4: { name: '企業總部樓層', cap: 60, cost: 2100000, rent: 120000 },
}
export type Floor = keyof typeof floors

export const decor = {
  artWall: { name: '藝術畫牆', cost: 18000 },
  sofa: { name: '高階會客沙發', cost: 36000 },
  plants: { name: '景觀植栽', cost: 8000 },
  reception: { name: '品牌接待櫃台', cost: 48000 },
  trophies: { name: '獎盃展示櫃', cost: 25000 },
  lamp: { name: '景觀落地燈', cost: 12000 },
}
export type DecorId = keyof typeof decor
