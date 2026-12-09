import {
  CASUAL_CAP_MIN,
  HATCH_MS,
  INSIGHT,
  MAX_MESSES,
  MIN,
  RUNAWAY_HUNGRY_MIN,
  RUNAWAY_MISTAKES,
  RUNAWAY_SICK_MIN,
  SICK_MISTAKE_MIN,
  STAGE_RULES,
  ratesFor,
  paced,
} from './constants'
import { evolve } from './evolution'
import { addInsight, careMistake, clone, finishCtx, log, makeCtx, type Ctx } from './state'
import type { CallKind, Ending, Pet, SaveFile } from './types'

/** Time away (real ms) after which a return counts as an absence. */
export const AWAY_THRESHOLD_MS = 60_000

export function sleepWindow(pet: Pet) {
  if (pet.stage === 'gone') return null
  const rules = STAGE_RULES[pet.stage]
  if (rules.bedtime === null || rules.wake === null) return null
  return { bedtime: rules.bedtime, wake: rules.wake }
}

/** A newborn stays awake for its first hour to meet the player, whatever the time. */
export const NEWBORN_AWAKE_MIN = 60

export function shouldBeAsleep(pet: Pet, clock: number): boolean {
  const w = sleepWindow(pet)
  if (!w) return false
  if (pet.stage === 'baby' && pet.stageMin < NEWBORN_AWAKE_MIN) return false
  const h = new Date(clock).getHours()
  return h >= w.bedtime || h < w.wake
}

export function openCall(ctx: Ctx, kind: CallKind) {
  const pet = ctx.save.pet
  if (pet.calls[kind]) return
  pet.calls[kind] = { openMin: 0, missed: false }
  log(ctx, 'call', { kind })
}

/** Closes calls whose cause has been answered. */
export function resolveCalls(pet: Pet) {
  if (pet.calls.hunger && pet.fullness > 0) delete pet.calls.hunger
  if (pet.calls.vigor && pet.vigor > 0) delete pet.calls.vigor
  if (pet.calls.lights && (!pet.asleep || !pet.lightsOn)) delete pet.calls.lights
}

export function getSick(ctx: Ctx, cause: string) {
  const pet = ctx.save.pet
  if (pet.sick || ctx.safe) return
  pet.sick = true
  pet.dosesNeeded = ctx.rng.int(1, 2)
  pet.sickMin = 0
  pet.sickMistakeGiven = false
  log(ctx, 'sick', { cause })
}

export function endLife(ctx: Ctx, ending: Ending, reason: string) {
  const pet = ctx.save.pet
  if (pet.stage === 'gone') return
  const form = pet.form
  pet.stage = 'gone'
  pet.ending = ending
  pet.calls = {}
  pet.asleep = false
  log(ctx, 'ending', {
    ending,
    reason,
    form,
    ageMin: pet.ageMin,
    careMistakes: pet.careMistakes,
    trainings: pet.trainings,
    battleWins: pet.battleWins,
  })
  if (ending === 'oldAge') {
    addInsight(ctx, INSIGHT.oldAge, 'reached old age')
    if (pet.careMistakes <= 5) addInsight(ctx, INSIGHT.carefulLife, 'full life with 5 or fewer care mistakes')
  }
}

function updateSleep(ctx: Ctx) {
  const pet = ctx.save.pet
  const sleepy = shouldBeAsleep(pet, ctx.save.clock)
  if (sleepy && !pet.asleep) {
    pet.asleep = true
    log(ctx, 'sleep', { lightsOn: pet.lightsOn })
    if (pet.lightsOn) openCall(ctx, 'lights')
  } else if (!sleepy && pet.asleep) {
    pet.asleep = false
    pet.lightsOn = true
    delete pet.calls.lights
    log(ctx, 'wake')
  }
}

/** Advances the pet by exactly one game minute. */
export function tickMinute(ctx: Ctx) {
  const pet = ctx.save.pet
  if (pet.stage === 'gone') return
  pet.ageMin += 1
  pet.stageMin += 1

  // Eggs hatch on their own timer in advanceCtx.
  if (pet.stage === 'egg') return

  const rules = STAGE_RULES[pet.stage]

  // Age open calls first, so a call opened this minute gets a full 15 minutes.
  resolveCalls(pet)
  for (const kind of Object.keys(pet.calls) as CallKind[]) {
    const call = pet.calls[kind]!
    if (call.missed || ctx.safe) continue
    call.openMin += 1
    if (call.openMin >= rules.callGrace) {
      call.missed = true
      careMistake(ctx, `${kind} call missed`)
    }
  }

  updateSleep(ctx)

  if (!pet.asleep) {
    const rates = ratesFor(pet.stage, pet.stageMin)
    pet.hungerTimer -= 1
    if (pet.hungerTimer <= 0) {
      pet.hungerTimer = rates.hungerEvery
      pet.fullness = Math.max(0, pet.fullness - 1)
      if (pet.fullness === 0) openCall(ctx, 'hunger')
    }
    pet.vigorTimer -= 1
    if (pet.vigorTimer <= 0) {
      pet.vigorTimer = rates.vigorEvery
      pet.vigor = Math.max(0, pet.vigor - 1)
      if (pet.vigor === 0) openCall(ctx, 'vigor')
    }
    pet.poopTimer -= 1
    if (pet.poopTimer <= 0) {
      pet.poopTimer = ctx.rng.int(rates.poopEvery[0], rates.poopEvery[1])
      if (pet.messes < MAX_MESSES) {
        pet.messes += 1
        log(ctx, 'mess', { messes: pet.messes })
      }
      if (pet.messes >= MAX_MESSES) getSick(ctx, 'too many messes')
    }
    pet.sicknessRollTimer -= 1
    if (pet.sicknessRollTimer <= 0) {
      pet.sicknessRollTimer = paced(60)
      if (pet.messes > 0 && ctx.rng.chance(0.1 * pet.messes)) getSick(ctx, 'messes left uncleaned')
    }
  }

  if (!ctx.safe) {
    pet.zeroFullnessMin = pet.fullness === 0 ? pet.zeroFullnessMin + 1 : 0
    if (pet.sick) {
      pet.sickMin += 1
      if (pet.sickMin >= SICK_MISTAKE_MIN && !pet.sickMistakeGiven) {
        pet.sickMistakeGiven = true
        careMistake(ctx, 'sickness left untreated')
      }
    }
  }

  if (!ctx.safe) {
    if (pet.careMistakes >= RUNAWAY_MISTAKES) return endLife(ctx, 'ranAway', 'too many care mistakes')
    if (pet.zeroFullnessMin >= RUNAWAY_HUNGRY_MIN) return endLife(ctx, 'ranAway', 'left hungry too long')
    if (pet.sick && pet.sickMin >= RUNAWAY_SICK_MIN) return endLife(ctx, 'ranAway', 'sickness untreated too long')
  }

  if (pet.stageMin >= pet.stageLengthMin) {
    if (pet.stage === 'adult') {
      if (!ctx.safe) endLife(ctx, 'oldAge', 'old age')
    } else {
      evolve(ctx)
    }
  }
}

/**
 * Advances a working context by game milliseconds, ticking on each whole
 * minute. An egg hatches at its exact moment, HATCH_MS after it appeared.
 */
export function advanceCtx(ctx: Ctx, ms: number) {
  const pet = ctx.save.pet
  if (pet.stage === 'egg') {
    const untilHatch = Math.max(0, pet.eggAt + HATCH_MS - ctx.save.clock)
    if (ms >= untilHatch) {
      advanceTicks(ctx, untilHatch)
      evolve(ctx)
      advanceTicks(ctx, ms - untilHatch)
      return
    }
  }
  advanceTicks(ctx, ms)
}

function advanceTicks(ctx: Ctx, ms: number) {
  const save = ctx.save
  let remaining = Math.max(0, ms)
  while (save.carryMs + remaining >= MIN) {
    const stepMs = MIN - save.carryMs
    save.clock += stepMs
    remaining -= stepMs
    save.carryMs = 0
    tickMinute(ctx)
  }
  save.clock += remaining
  save.carryMs += remaining
}

/** Pure: returns a new save advanced by `ms` of game time. */
export function step(save: SaveFile, ms: number, safe = false): SaveFile {
  const ctx = makeCtx(clone(save), safe)
  advanceCtx(ctx, ms)
  return finishCtx(ctx)
}

export interface AwaySummary {
  awayMin: number
  simulatedMin: number
  capped: boolean
  hungry: number
  tired: number
  messes: number
  sick: boolean
  mistakes: number
  evolvedTo: string[]
  hatched: boolean
  ended: Ending | null
}

function summarize(save: SaveFile, fromIndex: number, awayMin: number, simulatedMin: number, capped: boolean): AwaySummary {
  const evs = save.events.slice(fromIndex)
  const count = (pred: (e: (typeof evs)[number]) => boolean) => evs.filter(pred).length
  return {
    awayMin,
    simulatedMin,
    capped,
    hungry: count((e) => e.kind === 'call' && e.data?.kind === 'hunger'),
    tired: count((e) => e.kind === 'call' && e.data?.kind === 'vigor'),
    messes: count((e) => e.kind === 'mess'),
    sick: evs.some((e) => e.kind === 'sick'),
    mistakes: count((e) => e.kind === 'mistake'),
    evolvedTo: evs.filter((e) => e.kind === 'evolve').map((e) => String(e.data?.to)),
    hatched: evs.some((e) => e.kind === 'hatch'),
    ended: (evs.find((e) => e.kind === 'ending')?.data?.ending as Ending | undefined) ?? null,
  }
}

export interface SyncResult {
  save: SaveFile
  away: AwaySummary | null
}

/**
 * Brings the save up to real time. Short gaps run as normal play. A gap over a
 * minute is an absence: Active replays it in full, Casual replays at most 2 h
 * in safe mode, lets the pet rest for the rest, and gives open calls a fresh
 * 15 min grace.
 */
export function sync(save: SaveFile, realNow: number): SyncResult {
  const elapsedReal = Math.max(0, realNow - save.lastRealAt)
  const gameMs = elapsedReal * save.settings.devSpeed
  if (elapsedReal < AWAY_THRESHOLD_MS) {
    const next = step(save, gameMs)
    next.lastRealAt = realNow
    return { save: next, away: null }
  }

  const ctx = makeCtx(clone(save), save.playStyle === 'casual')
  const startIndex = ctx.save.events.length
  const awayMin = Math.round(gameMs / MIN)
  let simulatedMs = gameMs
  let capped = false
  if (save.playStyle === 'casual') {
    simulatedMs = Math.min(gameMs, CASUAL_CAP_MIN * MIN)
    capped = gameMs > simulatedMs
  }
  advanceCtx(ctx, simulatedMs)
  if (capped) {
    // The pet rests: the clock jumps to now without simulating the rest.
    // The next tick puts it to sleep or wakes it to match the local time.
    ctx.save.clock += gameMs - simulatedMs
  }
  if (save.playStyle === 'casual') {
    for (const call of Object.values(ctx.save.pet.calls)) if (call && !call.missed) call.openMin = 0
  }
  const summary = summarize(ctx.save, startIndex, awayMin, Math.round(simulatedMs / MIN), capped)
  ctx.safe = false
  log(ctx, 'away', { awayMin, simulatedMin: summary.simulatedMin, capped })
  const next = finishCtx(ctx)
  next.lastRealAt = realNow
  return { save: next, away: summary }
}
