import { FORMS, MAX_METER, MAX_WEIGHT, MIN_WEIGHT, REWARD_WINDOW_MS, TREAT_CAP } from './constants'
import { fight } from './battle'
import { checkGoals } from './goals'
import { buyUnlock } from './unlocks'
import { careMistake, clone, finishCtx, log, makeCtx, newPet, type Ctx } from './state'
import { openCall, resolveCalls } from './step'
import type { Action, ActionResult, Reaction, SaveFile } from './types'

type Out = { message: string; reaction: Reaction }

const say = (message: string, reaction: Reaction = 'none'): Out => ({ message, reaction })

function clampWeight(w: number) {
  return Math.min(MAX_WEIGHT, Math.max(MIN_WEIGHT, w))
}

function openReward(ctx: Ctx) {
  const pet = ctx.save.pet
  pet.rewardUntil = ctx.save.clock + REWARD_WINDOW_MS
  pet.treatsInRow = 0
  pet.refusingTreats = false
}

/** Blocks actions that need an awake, visible pet. Returns a message if blocked. */
function blocked(ctx: Ctx, verb: string): Out | null {
  const pet = ctx.save.pet
  const name = FORMS[pet.form].name
  if (pet.stage === 'gone') return say('Find a new egg to begin again.')
  if (pet.stage === 'egg') return say(`The egg is still wobbling. It can't ${verb} yet.`)
  if (pet.asleep) return say(`Shh, ${name} is asleep.`)
  if (!pet.lightsOn) return say(`It's too dark to ${verb}. Turn the lights on first.`)
  return null
}

function feed(ctx: Ctx): Out {
  const b = blocked(ctx, 'eat')
  if (b) return b
  const pet = ctx.save.pet
  const name = FORMS[pet.form].name
  if (pet.fullness >= MAX_METER) return say(`${name} turns away. It's full.`, 'refuse')
  pet.fullness += 1
  pet.weight = clampWeight(pet.weight + 1)
  pet.treatsInRow = 0
  log(ctx, 'feed', { fullness: pet.fullness, weight: pet.weight })
  return say('Munch munch. Fullness +1.', 'eat')
}

function treat(ctx: Ctx): Out {
  const b = blocked(ctx, 'eat')
  if (b) return b
  const pet = ctx.save.pet
  const name = FORMS[pet.form].name
  const reward = ctx.save.clock < pet.rewardUntil
  if (pet.refusingTreats) return say(`${name} turns its nose up. Train or battle first.`, 'refuse')
  if (pet.treatsInRow >= TREAT_CAP) return say(`That's ${TREAT_CAP} treats in a row. ${name} wants a real meal.`, 'refuse')
  pet.treatsInRow += 1
  if (reward) {
    pet.vigor = Math.min(MAX_METER, pet.vigor + 2)
    log(ctx, 'treat', { reward: true, vigor: pet.vigor, weight: pet.weight })
    return say('Reward treat! Vigor +2.', 'happy')
  }
  if (pet.fullness >= MAX_METER && pet.vigor >= MAX_METER) {
    pet.weight = clampWeight(pet.weight + 2)
    pet.refusingTreats = true
    log(ctx, 'treat', { reward: false, spoiled: true, weight: pet.weight })
    careMistake(ctx, 'spoiled with a treat')
    return say(`${name} was already full and lively. Too many sweets spoil it.`, 'eat')
  }
  pet.vigor = Math.min(MAX_METER, pet.vigor + 1)
  pet.weight = clampWeight(pet.weight + 2)
  log(ctx, 'treat', { reward: false, vigor: pet.vigor, weight: pet.weight })
  return say('A sweet treat. Vigor +1.', 'eat')
}

function clean(ctx: Ctx): Out {
  const pet = ctx.save.pet
  if (pet.stage === 'gone') return say('Find a new egg to begin again.')
  if (pet.messes === 0) return say('Nothing to clean.')
  const n = pet.messes
  pet.messes = 0
  log(ctx, 'clean', { messes: n })
  return say('All clean!', 'happy')
}

function medicine(ctx: Ctx): Out {
  const pet = ctx.save.pet
  if (pet.stage === 'gone' || pet.stage === 'egg') return say('Nothing needs medicine right now.')
  const name = FORMS[pet.form].name
  if (!pet.sick) return say(`${name} is healthy and refuses medicine.`, 'refuse')
  pet.dosesNeeded -= 1
  log(ctx, 'medicine', { dosesLeft: pet.dosesNeeded })
  if (pet.dosesNeeded > 0) return say('Bitter! It needs one more dose.', 'refuse')
  pet.sick = false
  pet.sickMin = 0
  pet.sickMistakeGiven = false
  log(ctx, 'healed')
  return say(`${name} feels better!`, 'happy')
}

function lights(ctx: Ctx): Out {
  const pet = ctx.save.pet
  if (pet.stage === 'gone') return say('Find a new egg to begin again.')
  pet.lightsOn = !pet.lightsOn
  log(ctx, 'lights', { on: pet.lightsOn, asleep: pet.asleep })
  const name = FORMS[pet.form].name
  if (pet.asleep) {
    if (pet.lightsOn) {
      openCall(ctx, 'lights')
      return say(`${name} squints. It's bedtime, so turn the lights back off soon.`)
    }
    return say('Lights off. Sweet dreams.')
  }
  return say(pet.lightsOn ? 'Lights on.' : `Lights off. ${name} isn't sleepy yet.`)
}

function train(ctx: Ctx, hits: number): Out {
  const b = blocked(ctx, 'train')
  if (b) return b
  const pet = ctx.save.pet
  const name = FORMS[pet.form].name
  if (pet.sick) return say(`${name} is too sick to train.`, 'refuse')
  const won = hits >= 3
  pet.trainings += 1
  pet.stageTrainings += 1
  if (pet.stageTrainings % 4 === 0) pet.grit = Math.min(MAX_METER, pet.grit + 1)
  if (won) pet.vigor = Math.min(MAX_METER, pet.vigor + 1)
  pet.weight = clampWeight(pet.weight - 2)
  openReward(ctx)
  log(ctx, 'train', { hits, won, trainings: pet.stageTrainings, grit: pet.grit })
  return won
    ? say(`Training win, ${hits} of 5! Vigor +1. A treat now is a reward.`, 'happy')
    : say(`Only ${hits} of 5. Good effort! A treat now is a reward.`, 'none')
}

function battle(ctx: Ctx): Out {
  const b = blocked(ctx, 'battle')
  if (b) return b
  const pet = ctx.save.pet
  const name = FORMS[pet.form].name
  if (pet.vigor === 0) return say(`${name} is too tired to battle. Try a treat.`, 'refuse')
  const result = fight(pet, ctx.rng)
  pet.battles += 1
  if (result.won) pet.battleWins += 1
  pet.vigor = Math.max(0, pet.vigor - 1)
  pet.weight = clampWeight(pet.weight - 4)
  openReward(ctx)
  log(ctx, 'battle', { opponent: result.opponent, won: result.won, sick: pet.sick })
  const foe = FORMS[result.opponent].name
  return result.won
    ? say(`${name} beat a wild ${foe}! A treat now is a reward.`, 'happy')
    : say(`A wild ${foe} won this time.${pet.sick ? ' Sick pets lose battles.' : ''}`, 'refuse')
}

function newEgg(ctx: Ctx): Out {
  const old = ctx.save.pet
  if (old.stage !== 'gone') return say('Your Glyphling is still here.')
  const generation = old.generation + 1
  ctx.save.pet = newPet(ctx.rng, ctx.save.clock, generation)
  log(ctx, 'newEgg', { generation })
  return say('A new egg! It hatches in a few seconds.', 'happy')
}

/** Pure: applies a player action at the save's current game time. */
export function reduce(save: SaveFile, action: Action): ActionResult {
  const ctx = makeCtx(clone(save))
  let out: Out
  switch (action.type) {
    case 'feed': out = feed(ctx); break
    case 'treat': out = treat(ctx); break
    case 'clean': out = clean(ctx); break
    case 'medicine': out = medicine(ctx); break
    case 'lights': out = lights(ctx); break
    case 'train': out = train(ctx, action.hits); break
    case 'battle': out = battle(ctx); break
    case 'newEgg': out = newEgg(ctx); break
    case 'unlock': out = say(buyUnlock(ctx, action.id)); break
  }
  resolveCalls(ctx.save.pet)
  const goals = checkGoals(ctx)
  if (goals.length) {
    const g = goals.map((x) => x.label).join(', ')
    const insight = goals.reduce((n, x) => n + x.insight, 0)
    out = { ...out, message: `${out.message} Goal done: ${g} (+${insight} Insight).` }
  }
  return { save: finishCtx(ctx), ...out }
}

/** Why training or battling can't start right now, or null if it can. */
export function cannotStart(save: SaveFile, kind: 'train' | 'battle'): string | null {
  const ctx = makeCtx(save)
  const b = blocked(ctx, kind)
  if (b) return b.message
  const pet = save.pet
  const name = FORMS[pet.form].name
  if (kind === 'train' && pet.sick) return `${name} is too sick to train.`
  if (kind === 'battle' && pet.vigor === 0) return `${name} is too tired to battle. Try a treat.`
  return null
}
