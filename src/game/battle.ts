import { FORMS } from './constants'
import type { Rng } from './rng'
import type { FormId, Pet } from './types'

const WILD: Record<string, FormId[]> = {
  baby: ['blip'],
  child: ['sprigling', 'smudgel'],
  adult: ['lumoth', 'clatterhorn', 'bramblet', 'goopa'],
}

/** Power from form, Grit, Vigor and weight (heavier or lighter than healthy costs power). */
export function battlePower(pet: Pet): number {
  const info = FORMS[pet.form]
  const weightOff = Math.abs(pet.weight - info.startWeight) / 10
  return info.power + pet.grit * 1.5 + pet.vigor * 0.5 - weightOff
}

export interface BattleOutcome {
  opponent: FormId
  won: boolean
  myPower: number
  theirPower: number
}

export function fight(pet: Pet, rng: Rng): BattleOutcome {
  const pool = WILD[pet.stage] ?? WILD.baby
  const opponent = pool[rng.int(0, pool.length - 1)]
  const theirPower = FORMS[opponent].power + rng.int(0, 4)
  const myPower = battlePower(pet)
  const winChance = 1 / (1 + Math.exp(-(myPower - theirPower) / 2))
  const won = !pet.sick && rng.chance(winChance)
  return { opponent, won, myPower, theirPower }
}
