import type { Industry, PolicyLine } from '../engine/types'

export const industries = {
  semiconductor: { premium: 3_000_000, commissionBps: 1000, complexity: 1.5,
    riChance: 0.45, annualAccident: 0.18, majorShare: 0.25, lines: ['property', 'marine', 'engineering'] },
  logistics: { premium: 1_800_000, commissionBps: 1500, complexity: 1.2,
    riChance: 0.25, annualAccident: 0.35, majorShare: 0.15, lines: ['marine', 'liability'] },
  renewables: { premium: 2_400_000, commissionBps: 1200, complexity: 1.4,
    riChance: 0.4, annualAccident: 0.25, majorShare: 0.25, lines: ['engineering', 'property', 'liability'] },
  manufacturing: { premium: 1_500_000, commissionBps: 1500, complexity: 1,
    riChance: 0.15, annualAccident: 0.2, majorShare: 0.15, lines: ['property', 'liability', 'engineering'] },
} as const satisfies Record<Industry, {
  premium: number; commissionBps: number; complexity: number; riChance: number
  annualAccident: number; majorShare: number; lines: readonly PolicyLine[]
}>

export const industryOrder = ['semiconductor', 'logistics', 'renewables', 'manufacturing'] as const

export const industryNames = { semiconductor: '半導體高科技', logistics: '海運物流', renewables: '再生能源', manufacturing: '工業製造' } as const
