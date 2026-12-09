import type { FormId, Stage } from './types'

/**
 * Game PACE. Rates (meter drops, droppings, sickness rolls) and stage lengths
 * are base values divided by PACE. Player-facing deadlines (15 min to answer a
 * call, 2 min reward window, 15 s hatch, neglect limits) are not paced.
 */
export const PACE = 2

export const MIN = 60_000
export const HOUR = 60
export const DAY = 24 * HOUR

export const MAX_METER = 4
export const CALL_GRACE_MIN = 15
export const REWARD_WINDOW_MS = 2 * MIN
export const TREAT_CAP = 3
/** The egg hatches this long after it appears (real ms, not paced). */
export const HATCH_MS = 15_000
export const MAX_MESSES = 4
export const MIN_WEIGHT = 5
export const MAX_WEIGHT = 99

export const SICK_MISTAKE_MIN = 6 * HOUR
export const RUNAWAY_MISTAKES = 20
export const RUNAWAY_HUNGRY_MIN = 2 * DAY
export const RUNAWAY_SICK_MIN = 24 * HOUR

/** Casual saves replay at most this much time away. */
export const CASUAL_CAP_MIN = 2 * HOUR

export const paced = (baseMin: number) => baseMin / PACE

export interface StageRules {
  hungerEvery: number
  vigorEvery: number
  /** Range for the next dropping, in game minutes. */
  poopEvery: [number, number]
  /** Local bedtime and wake hour. Eggs never sleep. */
  bedtime: number | null
  wake: number | null
  /** Minutes a call can wait before it counts as a care mistake. */
  callGrace: number
}

export const STAGE_RULES: Record<Exclude<Stage, 'gone'>, StageRules> = {
  egg: { hungerEvery: Infinity, vigorEvery: Infinity, poopEvery: [Infinity, Infinity], bedtime: null, wake: null, callGrace: CALL_GRACE_MIN },
  // The Blip stage is a fast 10-minute tutorial: needs come every few minutes and calls wait 3 min.
  baby: { hungerEvery: 3, vigorEvery: 4, poopEvery: [4, 6], bedtime: 20, wake: 8, callGrace: 3 },
  child: { hungerEvery: paced(75), vigorEvery: paced(75), poopEvery: [paced(180), paced(240)], bedtime: 21, wake: 8, callGrace: CALL_GRACE_MIN },
  adult: { hungerEvery: paced(90), vigorEvery: paced(90), poopEvery: [paced(180), paced(240)], bedtime: 22, wake: 8, callGrace: CALL_GRACE_MIN },
}

/** A new child's needs start quick and ease to its normal rates over this many minutes. */
export const CHILD_WARMUP_MIN = 180
const CHILD_WARMUP_START = { hungerEvery: 8, vigorEvery: 10, poopEvery: [15, 20] as [number, number] }

export interface Rates {
  hungerEvery: number
  vigorEvery: number
  poopEvery: [number, number]
}

/** Need rates for a stage, including the child's warm-up after it evolves. */
export function ratesFor(stage: Exclude<Stage, 'gone'>, stageMin: number): Rates {
  const rules = STAGE_RULES[stage]
  if (stage !== 'child') return rules
  const w = Math.min(1, stageMin / CHILD_WARMUP_MIN)
  const mix = (a: number, b: number) => a + (b - a) * w
  const s = CHILD_WARMUP_START
  return {
    hungerEvery: mix(s.hungerEvery, rules.hungerEvery),
    vigorEvery: mix(s.vigorEvery, rules.vigorEvery),
    poopEvery: [Math.round(mix(s.poopEvery[0], rules.poopEvery[0])), Math.round(mix(s.poopEvery[1], rules.poopEvery[1]))],
  }
}

/** Base stage lengths (before PACE). */
/** The Blip stage lasts 10 minutes (not paced). */
export const BABY_LENGTH = 10
export const CHILD_LENGTH = paced(3 * DAY)
/** Adult lifespan is 5 days plus bonuses, paced from 10 to 16 base days. */
export const ADULT_BASE_LENGTH = paced(10 * DAY)

export interface FormInfo {
  name: string
  stage: Stage
  blurb: string
  /** Battle power base. */
  power: number
  startWeight: number
}

export const FORMS: Record<FormId, FormInfo> = {
  egg: { name: 'Egg', stage: 'egg', blurb: 'Something wriggles inside', power: 0, startWeight: 5 },
  blip: { name: 'Blip', stage: 'baby', blurb: 'A newborn spark', power: 1, startWeight: 5 },
  sprigling: { name: 'Sprigling', stage: 'child', blurb: 'Leafy sprout', power: 3, startWeight: 10 },
  smudgel: { name: 'Smudgel', stage: 'child', blurb: 'Ink blob', power: 2, startWeight: 12 },
  lumoth: { name: 'Lumoth', stage: 'adult', blurb: 'Light moth, top power', power: 9, startWeight: 20 },
  clatterhorn: { name: 'Clatterhorn', stage: 'adult', blurb: 'Armoured beetle, tough', power: 8, startWeight: 30 },
  bramblet: { name: 'Bramblet', stage: 'adult', blurb: 'Thorny shrub, steady', power: 6, startWeight: 22 },
  goopa: { name: 'Goopa', stage: 'adult', blurb: 'Lazy slime, weakest', power: 4, startWeight: 28 },
}

export const INSIGHT = {
  firstHatch: 5,
  evolution: 10,
  newForm: 15,
  oldAge: 25,
  carefulLife: 25,
} as const
