import {
  ADULT_BASE_LENGTH,
  BABY_LENGTH,
  CHILD_LENGTH,
  DAY,
  FORMS,
  INSIGHT,
  ratesFor,
  paced,
} from './constants'
import { addInsight, discover, log, type Ctx } from './state'
import type { FormId, Pet } from './types'

/** Care mistakes during the baby stage choose the child. */
export function pickChild(pet: Pet): FormId {
  return pet.stageMistakes <= 1 ? 'sprigling' : 'smudgel'
}

/** Training count during the child stage chooses the adult. */
export function pickAdult(pet: Pet): FormId {
  const trained = pet.stageTrainings >= 16
  if (pet.form === 'sprigling') return trained && pet.stageMistakes <= 2 ? 'lumoth' : 'bramblet'
  return trained ? 'clatterhorn' : 'goopa'
}

/** Healthy adult weight: within 10 g of the form's starting weight. */
export function healthyWeight(pet: Pet): boolean {
  return Math.abs(pet.weight - FORMS[pet.form].startWeight) <= 10
}

/**
 * Adult lifespan: 5 game days, plus up to 1.5 days of luck, plus 1 day for 5 or
 * fewer care mistakes, plus half a day at a healthy weight (5 to 8 days total).
 */
export function adultLength(ctx: Ctx, pet: Pet): number {
  let len = ADULT_BASE_LENGTH
  len += ctx.rng.int(0, Math.round(paced(3 * DAY)))
  if (pet.careMistakes <= 5) len += paced(2 * DAY)
  if (healthyWeight(pet)) len += paced(1 * DAY)
  return len
}

function resetStageTimers(ctx: Ctx, pet: Pet) {
  const rules = ratesFor(pet.stage as Exclude<typeof pet.stage, 'gone'>, 0)
  pet.hungerTimer = rules.hungerEvery
  pet.vigorTimer = rules.vigorEvery
  pet.poopTimer = ctx.rng.int(rules.poopEvery[0], rules.poopEvery[1])
  pet.stageMin = 0
}

/** Moves the pet to its next form. Returns true if it changed. */
export function evolve(ctx: Ctx): boolean {
  const pet = ctx.save.pet
  const from = pet.form
  let to: FormId
  const conditions = {
    from,
    careMistakes: pet.stageMistakes,
    trainings: pet.stageTrainings,
    battles: pet.battles,
    battleWins: pet.battleWins,
    weight: pet.weight,
    grit: pet.grit,
    ageMin: pet.ageMin,
  }
  switch (pet.stage) {
    case 'egg':
      to = 'blip'
      pet.stage = 'baby'
      pet.stageLengthMin = BABY_LENGTH
      break
    case 'baby':
      to = pickChild(pet)
      pet.stage = 'child'
      pet.stageLengthMin = CHILD_LENGTH
      break
    case 'child':
      to = pickAdult(pet)
      pet.stage = 'adult'
      break
    default:
      return false
  }
  pet.form = to
  pet.weight = Math.max(pet.weight, FORMS[to].startWeight)
  if (pet.stage === 'adult') pet.stageLengthMin = adultLength(ctx, pet)
  pet.grit = 0
  pet.stageMistakes = 0
  pet.stageTrainings = 0
  resetStageTimers(ctx, pet)

  if (from === 'egg') {
    log(ctx, 'hatch', { form: to })
    if (!ctx.save.events.some((e) => e.kind === 'insight' && e.data?.reason === 'first hatch')) {
      addInsight(ctx, INSIGHT.firstHatch, 'first hatch')
    }
  } else {
    log(ctx, 'evolve', { ...conditions, to })
    addInsight(ctx, INSIGHT.evolution, `evolved into ${to}`)
  }
  discover(ctx, to)
  return true
}
