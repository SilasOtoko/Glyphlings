export type PlayStyle = 'active' | 'casual'

export type Stage = 'egg' | 'baby' | 'child' | 'adult' | 'gone'

export type FormId =
  | 'egg'
  | 'blip'
  | 'sprigling'
  | 'smudgel'
  | 'lumoth'
  | 'bramblet'
  | 'clatterhorn'
  | 'goopa'

export type CallKind = 'hunger' | 'vigor' | 'lights'

export interface Call {
  /** Game minutes the call has been open. */
  openMin: number
  /** True once the 15 min window passed and a care mistake was counted. */
  missed: boolean
}

export type Ending = 'oldAge' | 'ranAway'

export interface Pet {
  id: string
  generation: number
  form: FormId
  stage: Stage
  /** Game minutes since the egg appeared. */
  ageMin: number
  /** Game minutes spent in the current stage. */
  stageMin: number
  /** Game minutes this stage lasts (adult: until old age). */
  stageLengthMin: number

  fullness: number
  vigor: number
  grit: number
  weight: number

  /** Minutes left until the next meter drop. */
  hungerTimer: number
  vigorTimer: number
  poopTimer: number
  /** Minutes until the next hourly sickness roll. */
  sicknessRollTimer: number

  messes: number
  sick: boolean
  dosesNeeded: number
  sickMin: number
  sickMistakeGiven: boolean
  zeroFullnessMin: number

  lightsOn: boolean
  asleep: boolean

  calls: Partial<Record<CallKind, Call>>

  careMistakes: number
  stageMistakes: number
  stageTrainings: number
  trainings: number
  battles: number
  battleWins: number

  treatsInRow: number
  refusingTreats: boolean
  /** Game clock (ms) until which a treat counts as a reward. */
  rewardUntil: number

  eggAt: number
  ending: Ending | null
}

export type EventKind =
  | 'newEgg'
  | 'hatch'
  | 'evolve'
  | 'feed'
  | 'treat'
  | 'clean'
  | 'medicine'
  | 'lights'
  | 'train'
  | 'battle'
  | 'call'
  | 'mistake'
  | 'mess'
  | 'sick'
  | 'healed'
  | 'sleep'
  | 'wake'
  | 'ending'
  | 'insight'
  | 'away'
  | 'goal'
  | 'unlock'

/** One entry in the append-only log that will feed the Field Journal. */
export interface GameEvent {
  /** Game clock time (ms since epoch, virtual). */
  t: number
  /** Pet id the event belongs to. */
  pet: string
  kind: EventKind
  data?: Record<string, string | number | boolean>
}

export interface Settings {
  sound: boolean
  /** Hidden dev multiplier: 1 for players, 60 to 600 for testing. */
  devSpeed: number
}

export interface SaveFile {
  version: 2
  playStyle: PlayStyle
  createdAt: number
  /** Virtual game clock in ms. Tracks real time, except after a capped Casual absence. */
  clock: number
  /** Sub-minute game time not yet simulated. */
  carryMs: number
  /** Real wall-clock time the save was last advanced. */
  lastRealAt: number
  rng: number
  pet: Pet
  events: GameEvent[]
  insight: number
  discovered: FormId[]
  /** First-session goals already finished (see goals.ts). */
  goalsDone: string[]
  /** Features bought with Insight (see unlocks.ts). */
  unlocks: string[]
  settings: Settings
}

export type Action =
  | { type: 'feed' }
  | { type: 'treat' }
  | { type: 'clean' }
  | { type: 'medicine' }
  | { type: 'lights' }
  | { type: 'train'; hits: number }
  | { type: 'battle' }
  | { type: 'newEgg' }
  | { type: 'unlock'; id: 'rewardTimer' | 'growthTimer' }

export type Reaction = 'eat' | 'happy' | 'refuse' | 'none'

export interface ActionResult {
  save: SaveFile
  message: string
  reaction: Reaction
}
