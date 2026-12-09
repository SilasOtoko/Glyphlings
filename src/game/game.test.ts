import { describe, expect, it } from 'vitest'
import { reduce } from './actions'
import { DAY, HOUR, MIN, REWARD_WINDOW_MS, STAGE_RULES } from './constants'
import { pickAdult, pickChild } from './evolution'
import { createSave } from './state'
import { step, sync } from './step'
import type { Action, SaveFile } from './types'
import { deserialize, serialize } from '../save/saveStore'

const H = HOUR * MIN
const D = DAY * MIN
const START = Date.parse('2026-12-09T09:00:00Z') // 9 AM UTC (tests run with TZ=UTC)

/** A Blip that just hatched (15 s after the egg appeared). */
function hatched(style: 'active' | 'casual' = 'active', seed = 42): SaveFile {
  return step(createSave(style, START, seed), 15_000)
}

/** A child form right after the 10-minute Blip stage, with fresh meters (about 9:10 AM). */
function grown(style: 'active' | 'casual' = 'active', seed = 42): SaveFile {
  const save = step(hatched(style, seed), 10 * MIN)
  const rules = STAGE_RULES.child
  Object.assign(save.pet, {
    fullness: 4, vigor: 4, messes: 0, calls: {}, sick: false, careMistakes: 0, stageMistakes: 0,
    hungerTimer: rules.hungerEvery, vigorTimer: rules.vigorEvery, poopTimer: rules.poopEvery[0],
  })
  return save
}

function act(save: SaveFile, ...actions: Action[]): SaveFile {
  for (const a of actions) save = reduce(save, a).save
  return save
}

/** A caring bot: answers every need each minute, trains `trainPerStage` times per stage. */
function liveCaredLife(seed: number, trainPerStage: number, maxDays = 14) {
  let save = createSave('active', START, seed)
  let trainedThisStage = 0
  let lastForm = save.pet.form
  for (let m = 0; m < maxDays * DAY && save.pet.stage !== 'gone'; m++) {
    save = step(save, MIN)
    const pet = save.pet
    if (pet.form !== lastForm) {
      lastForm = pet.form
      trainedThisStage = 0
    }
    if (pet.stage === 'gone' || pet.stage === 'egg') continue
    if (pet.asleep) {
      if (pet.lightsOn) save = act(save, { type: 'lights' })
      continue
    }
    if (pet.messes > 0) save = act(save, { type: 'clean' })
    if (pet.sick) save = act(save, { type: 'medicine' })
    if (pet.fullness < 3) save = act(save, { type: 'feed' })
    if (pet.vigor < 2) save = act(save, { type: 'treat' })
    if (pet.stage === 'child' && trainedThisStage < trainPerStage && m % 30 === 0) {
      save = act(save, { type: 'train', hits: 4 })
      trainedThisStage++
    }
  }
  return save
}

describe('hatching and evolution', () => {
  it('hatches into a Blip after 15 seconds', () => {
    const egg = createSave('active', START, 1)
    expect(step(egg, 14_000).pet.form).toBe('egg')
    const baby = step(egg, 15_000)
    expect(baby.pet.form).toBe('blip')
    expect(baby.events.some((e) => e.kind === 'hatch')).toBe(true)
    expect(baby.insight).toBeGreaterThan(0)
  })

  it('picks the child by baby-stage care mistakes', () => {
    const pet = hatched().pet
    expect(pickChild({ ...pet, stageMistakes: 1 })).toBe('sprigling')
    expect(pickChild({ ...pet, stageMistakes: 2 })).toBe('smudgel')
  })

  it('picks the adult by child-stage training', () => {
    const pet = hatched().pet
    expect(pickAdult({ ...pet, form: 'sprigling', stageTrainings: 16, stageMistakes: 2 })).toBe('lumoth')
    expect(pickAdult({ ...pet, form: 'sprigling', stageTrainings: 16, stageMistakes: 3 })).toBe('bramblet')
    expect(pickAdult({ ...pet, form: 'sprigling', stageTrainings: 15, stageMistakes: 0 })).toBe('bramblet')
    expect(pickAdult({ ...pet, form: 'smudgel', stageTrainings: 16 })).toBe('clatterhorn')
    expect(pickAdult({ ...pet, form: 'smudgel', stageTrainings: 3 })).toBe('goopa')
  })
})

describe('meters and calls', () => {
  it('drops Fullness every 3 min for a Blip', () => {
    const save = step(hatched(), 3 * MIN)
    expect(save.pet.fullness).toBe(3)
  })

  it('evolves from Blip after 10 minutes', () => {
    expect(step(hatched(), 9 * MIN).pet.stage).toBe('baby')
    expect(step(hatched(), 10 * MIN).pet.stage).toBe('child')
  })

  it('a Blip call counts as a mistake after 3 minutes', () => {
    let save = hatched()
    save.pet.fullness = 1
    save.pet.hungerTimer = 1
    save = step(save, MIN)
    expect(save.pet.calls.hunger).toBeDefined()
    save = step(save, 2 * MIN)
    expect(save.pet.careMistakes).toBe(0)
    save = step(save, MIN)
    expect(save.events.some((e) => e.kind === 'mistake' && e.data?.reason === 'hunger call missed')).toBe(true)
  })

  it('counts a care mistake when a hunger call goes unanswered 15 min', () => {
    let save = grown()
    save.pet.fullness = 1
    save.pet.hungerTimer = 1
    save = step(save, MIN)
    expect(save.pet.calls.hunger).toBeDefined()
    save = step(save, 14 * MIN)
    expect(save.pet.careMistakes).toBe(0)
    save = step(save, 1 * MIN)
    expect(save.pet.careMistakes).toBe(1)
    // A missed call counts once.
    save = step(save, 20 * MIN)
    expect(save.events.filter((e) => e.kind === 'mistake' && e.data?.reason === 'hunger call missed')).toHaveLength(1)
  })

  it('answering a call in time costs nothing', () => {
    let save = grown()
    save.pet.fullness = 1
    save.pet.hungerTimer = 1
    save = step(save, 10 * MIN)
    save = act(save, { type: 'feed' })
    expect(save.pet.calls.hunger).toBeUndefined()
    save = step(save, 10 * MIN)
    expect(save.pet.careMistakes).toBe(0)
  })

  it('refuses food when full', () => {
    const r = reduce(grown(), { type: 'feed' })
    expect(r.reaction).toBe('refuse')
    expect(r.save.pet.weight).toBe(10)
  })
})

describe('treats', () => {
  it('gives +1 Vigor and +2 g outside the reward window', () => {
    let save = grown()
    save.pet.vigor = 2
    save = act(save, { type: 'treat' })
    expect(save.pet.vigor).toBe(3)
    expect(save.pet.weight).toBe(12)
  })

  it('is a reward within 2 min of training: +2 Vigor, no weight', () => {
    let save = grown()
    save.pet.vigor = 1
    save.pet.weight = 10
    save = act(save, { type: 'train', hits: 2 })
    const w = save.pet.weight
    save = step(save, REWARD_WINDOW_MS - 1000)
    save = act(save, { type: 'treat' })
    expect(save.pet.vigor).toBe(3)
    expect(save.pet.weight).toBe(w)
  })

  it('stops being a reward after 2 min', () => {
    let save = grown()
    save.pet.vigor = 1
    save = act(save, { type: 'train', hits: 2 })
    save = step(save, REWARD_WINDOW_MS + 1000)
    save = act(save, { type: 'treat' })
    expect(save.pet.vigor).toBe(2)
  })

  it('spoils when Fullness and Vigor are full: care mistake, then refuses until training', () => {
    let save = grown()
    const r = reduce(save, { type: 'treat' })
    save = r.save
    expect(save.pet.careMistakes).toBe(1)
    expect(save.pet.refusingTreats).toBe(true)
    save.pet.vigor = 1
    expect(reduce(save, { type: 'treat' }).reaction).toBe('refuse')
    save = act(save, { type: 'train', hits: 4 })
    expect(save.pet.refusingTreats).toBe(false)
  })

  it('caps at 3 in a row; a meal resets the count', () => {
    let save = grown()
    save.pet.vigor = 0
    save.pet.fullness = 2
    save = act(save, { type: 'treat' }, { type: 'treat' }, { type: 'treat' })
    save.pet.vigor = 0
    expect(reduce(save, { type: 'treat' }).reaction).toBe('refuse')
    save = act(save, { type: 'feed' })
    expect(reduce(save, { type: 'treat' }).reaction).toBe('eat')
  })
})

describe('sleep', () => {
  it('sleeps at bedtime, stats freeze, and lights left on is a mistake', () => {
    let save = grown() // about 9:10 AM
    save = step(save, 12 * H + 13 * MIN) // about 9:23 PM, past the child's 9 PM bedtime
    expect(save.pet.asleep).toBe(true)
    const full = save.pet.fullness
    expect(save.pet.careMistakes).toBeGreaterThanOrEqual(1)
    expect(save.events.some((e) => e.data?.reason === 'lights call missed')).toBe(true)
    save = step(save, 2 * H)
    expect(save.pet.fullness).toBe(full)
  })

  it('turning the lights off in time avoids the mistake', () => {
    let save = grown()
    save = step(save, 11 * H + 51 * MIN) // about 9:01 PM
    expect(save.pet.asleep).toBe(true)
    const before = save.pet.careMistakes
    save = act(save, { type: 'lights' })
    save = step(save, 30 * MIN)
    expect(save.pet.careMistakes).toBe(before)
  })
})

describe('play styles and catch-up', () => {
  it('Casual caps offline time at 2 h with no mistakes and a fresh grace', () => {
    const save = hatched('casual')
    const { save: back, away } = sync(save, save.lastRealAt + 10 * H)
    expect(away?.capped).toBe(true)
    expect(away?.simulatedMin).toBe(120)
    expect(back.pet.careMistakes).toBe(0)
    expect(back.pet.stage).not.toBe('gone')
    for (const call of Object.values(back.pet.calls)) expect(call?.openMin).toBe(0)
  })

  it('Active replays the whole absence, mistakes included', () => {
    const save = hatched('active')
    const { save: back, away } = sync(save, save.lastRealAt + 10 * H)
    expect(away?.capped).toBe(false)
    expect(away?.simulatedMin).toBe(600)
    expect(back.pet.careMistakes).toBeGreaterThan(0)
  })

  it('Active pets can run away while you are gone', () => {
    const save = hatched('active')
    const { save: back } = sync(save, save.lastRealAt + 4 * D)
    expect(back.pet.ending).toBe('ranAway')
  })

  it('catch-up is deterministic for the same save', () => {
    const save = hatched('active', 7)
    const a = sync(save, save.lastRealAt + 30 * H).save
    const b = sync(save, save.lastRealAt + 30 * H).save
    expect(serialize(a)).toBe(serialize(b))
  })

  it('saves round-trip through JSON', () => {
    const save = createSave('casual', START, 3)
    const back = deserialize(serialize(save))!
    expect(back.pet.hungerTimer).toBe(Infinity)
    expect(back.pet.stageLengthMin).toBe(Infinity)
    expect(back.playStyle).toBe('casual')
  })
})

describe('full lives (Phase 1 checkpoint)', () => {
  it('a well-cared, well-trained pet becomes Lumoth and reaches old age', () => {
    const save = liveCaredLife(11, 20)
    expect(save.pet.ending).toBe('oldAge')
    const evolved = save.events.filter((e) => e.kind === 'evolve').map((e) => e.data?.to)
    expect(evolved).toEqual(['sprigling', 'lumoth'])
    const days = save.pet.ageMin / DAY
    expect(days).toBeGreaterThanOrEqual(6)
    expect(days).toBeLessThanOrEqual(10.5)
    expect(save.insight).toBeGreaterThanOrEqual(60)
  })

  it('an untrained pet becomes Bramblet', () => {
    const save = liveCaredLife(12, 0)
    const evolved = save.events.filter((e) => e.kind === 'evolve').map((e) => e.data?.to)
    expect(evolved).toEqual(['sprigling', 'bramblet'])
  })

  it('a neglected pet runs away', () => {
    const save = step(createSave('active', START, 5), 5 * D)
    expect(save.pet.ending).toBe('ranAway')
    expect(save.events.at(-1)?.kind).toBe('ending')
  })

  it('a new egg arrives after the ending', () => {
    let save = step(createSave('active', START, 5), 5 * D)
    save = act(save, { type: 'newEgg' })
    expect(save.pet.stage).toBe('egg')
    expect(save.pet.generation).toBe(2)
  })
})

describe('newborns', () => {
  it('a Blip hatched at night stays awake through its 10-minute stage', () => {
    const night = Date.parse('2026-12-09T23:00:00Z')
    let save = step(createSave('active', night, 9), 15_000)
    expect(save.pet.form).toBe('blip')
    save = step(save, 9 * MIN)
    expect(save.pet.asleep).toBe(false)
    save = step(save, 2 * MIN)
    expect(save.pet.stage).toBe('child')
    expect(save.pet.asleep).toBe(true)
  })
})

describe('save migrations', () => {
  it('turns a version 1 seed save into an egg save', () => {
    const v2 = createSave('active', START, 4)
    const v1 = JSON.parse(serialize(v2))
    v1.version = 1
    v1.pet.form = 'seed'
    v1.pet.stage = 'seed'
    v1.pet.plantedAt = v1.pet.eggAt
    delete v1.pet.eggAt
    v1.discovered = ['seed']
    v1.events = [{ t: START, pet: v1.pet.id, kind: 'plant', data: { generation: 1 } }]
    const back = deserialize(JSON.stringify(v1))!
    expect(back.version).toBe(2)
    expect(back.pet.form).toBe('egg')
    expect(back.pet.stage).toBe('egg')
    expect(back.pet.eggAt).toBe(START)
    expect(back.discovered).toEqual(['egg'])
    expect(back.events[0].kind).toBe('newEgg')
    expect(step(back, 3 * MIN).pet.form).toBe('blip')
  })
})

describe('first hour', () => {
  it('a new child gets hungry quickly, then eases to its normal pace', () => {
    let save = grown()
    save.pet.hungerTimer = 8
    save = step(save, 8 * MIN)
    expect(save.pet.fullness).toBe(3)
    const late = grown()
    late.pet.stageMin = 300
    late.pet.hungerTimer = 1
    const after = step(late, MIN)
    expect(after.pet.hungerTimer).toBeCloseTo(37.5)
  })

  it('goals award Insight once', () => {
    let save = grown()
    save.pet.fullness = 2
    const before = save.insight
    const r = reduce(save, { type: 'feed' })
    expect(r.message).toContain('Goal done: Feed a meal')
    save = act(r.save, { type: 'feed' })
    expect(save.insight).toBe(before + 5)
    expect(save.goalsDone).toEqual(['feed'])
  })
})

describe('insight unlocks', () => {
  it('spends Insight once and refuses when short', () => {
    let save = grown()
    save.insight = 32
    save = reduce(save, { type: 'unlock', id: 'rewardTimer' }).save
    expect(save.unlocks).toEqual(['rewardTimer'])
    expect(save.insight).toBe(2)
    const r = reduce(save, { type: 'unlock', id: 'growthTimer' })
    expect(r.save.unlocks).toEqual(['rewardTimer'])
    expect(r.message).toContain('needs 25 Insight')
    expect(reduce(save, { type: 'unlock', id: 'rewardTimer' }).save.insight).toBe(2)
  })

  it('counts down to the next evolution', async () => {
    const { growthSecondsLeft } = await import('./state')
    const egg = createSave('active', START, 1)
    expect(growthSecondsLeft(egg)).toBe(15)
    const left = growthSecondsLeft(step(hatched(), 4 * MIN))!
    expect(left).toBeGreaterThan(5 * 60)
    expect(left).toBeLessThanOrEqual(6 * 60)
  })
})
