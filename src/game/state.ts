import { FORMS, HATCH_MS, INSIGHT, MAX_METER, MIN } from './constants'
import { makeRng, randomSeed, type Rng } from './rng'
import type { EventKind, FormId, GameEvent, Pet, PlayStyle, SaveFile } from './types'

/** Mutable working context used inside step() and reduce(). */
export interface Ctx {
  save: SaveFile
  rng: Rng
  /** Casual capped catch-up: nothing adds a mistake, worsens sickness or ends the life. */
  safe: boolean
}

export function makeCtx(save: SaveFile, safe = false): Ctx {
  return { save, rng: makeRng(save.rng), safe }
}

export function finishCtx(ctx: Ctx): SaveFile {
  ctx.save.rng = ctx.rng.state()
  return ctx.save
}

export function clone(save: SaveFile): SaveFile {
  return structuredClone(save)
}

export function log(ctx: Ctx, kind: EventKind, data?: GameEvent['data']) {
  ctx.save.events.push({ t: ctx.save.clock, pet: ctx.save.pet.id, kind, ...(data ? { data } : {}) })
}

export function addInsight(ctx: Ctx, amount: number, reason: string) {
  ctx.save.insight += amount
  log(ctx, 'insight', { amount, reason })
}

export function discover(ctx: Ctx, form: FormId) {
  if (ctx.save.discovered.includes(form)) return
  ctx.save.discovered.push(form)
  if (form !== 'egg') addInsight(ctx, INSIGHT.newForm, `discovered ${form}`)
}

export function careMistake(ctx: Ctx, reason: string) {
  if (ctx.safe) return
  const pet = ctx.save.pet
  pet.careMistakes += 1
  pet.stageMistakes += 1
  log(ctx, 'mistake', { reason, total: pet.careMistakes })
}

export function newPet(rng: Rng, clock: number, generation: number): Pet {
  return {
    id: `${clock.toString(36)}-${rng.int(0, 1e6).toString(36)}`,
    generation,
    form: 'egg',
    stage: 'egg',
    ageMin: 0,
    stageMin: 0,
    stageLengthMin: Infinity,
    fullness: MAX_METER,
    vigor: MAX_METER,
    grit: 0,
    weight: FORMS.egg.startWeight,
    hungerTimer: Infinity,
    vigorTimer: Infinity,
    poopTimer: Infinity,
    sicknessRollTimer: 60,
    messes: 0,
    sick: false,
    dosesNeeded: 0,
    sickMin: 0,
    sickMistakeGiven: false,
    zeroFullnessMin: 0,
    lightsOn: true,
    asleep: false,
    calls: {},
    careMistakes: 0,
    stageMistakes: 0,
    stageTrainings: 0,
    trainings: 0,
    battles: 0,
    battleWins: 0,
    treatsInRow: 0,
    refusingTreats: false,
    rewardUntil: 0,
    eggAt: clock,
    ending: null,
  }
}

export function createSave(playStyle: PlayStyle, now = Date.now(), seed = randomSeed()): SaveFile {
  const rng = makeRng(seed)
  const pet = newPet(rng, now, 1)
  const save: SaveFile = {
    version: 2,
    playStyle,
    createdAt: now,
    clock: now,
    carryMs: 0,
    lastRealAt: now,
    rng: rng.state(),
    pet,
    events: [],
    insight: 0,
    discovered: [],
    goalsDone: [],
    unlocks: [],
    settings: { sound: true, devSpeed: 1 },
  }
  const ctx: Ctx = { save, rng, safe: false }
  log(ctx, 'newEgg', { generation: 1, playStyle })
  discover(ctx, 'egg')
  return finishCtx(ctx)
}

/** Whole game days since the egg appeared, counting from Day 1. */
export function petDay(pet: Pet): number {
  return Math.floor(pet.ageMin / (24 * 60)) + 1
}

export function rewardOpen(save: SaveFile): boolean {
  return save.clock < save.pet.rewardUntil
}

/** Seconds until the egg hatches or the pet evolves, or null for an adult or a finished life. */
export function growthSecondsLeft(save: SaveFile): number | null {
  const pet = save.pet
  if (pet.stage === 'egg') return Math.max(0, Math.ceil((pet.eggAt + HATCH_MS - save.clock) / 1000))
  if (pet.stage === 'baby' || pet.stage === 'child') {
    return Math.max(0, Math.ceil((pet.stageLengthMin - pet.stageMin) * 60 - save.carryMs / 1000))
  }
  return null
}

export function rewardSecondsLeft(save: SaveFile): number {
  return Math.max(0, Math.ceil((save.pet.rewardUntil - save.clock) / 1000))
}

export const isAlive = (pet: Pet) => pet.stage !== 'gone'

export { MIN }
