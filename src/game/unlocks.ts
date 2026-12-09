import { log, type Ctx } from './state'
import type { SaveFile } from './types'

/** Features the player buys with Insight. Bought once per save file. */
export interface Unlock {
  id: UnlockId
  name: string
  description: string
  cost: number
}

export type UnlockId = 'rewardTimer' | 'growthTimer'

export const UNLOCKS: Unlock[] = [
  {
    id: 'rewardTimer',
    name: 'Treat timer',
    description: 'After training or a battle, shows how long a treat still counts as a reward.',
    cost: 30,
  },
  {
    id: 'growthTimer',
    name: 'Growth timer',
    description: 'Shows how long until your pet hatches or evolves.',
    cost: 25,
  },
]

export const hasUnlock = (save: SaveFile, id: UnlockId) => save.unlocks.includes(id)

/** Spends Insight on an unlock. Returns a message for the player. */
export function buyUnlock(ctx: Ctx, id: UnlockId): string {
  const save = ctx.save
  const unlock = UNLOCKS.find((u) => u.id === id)
  if (!unlock) return 'That unlock does not exist.'
  if (save.unlocks.includes(id)) return `${unlock.name} is already unlocked.`
  if (save.insight < unlock.cost) return `${unlock.name} needs ${unlock.cost} Insight. You have ${save.insight}.`
  save.insight -= unlock.cost
  save.unlocks.push(id)
  log(ctx, 'unlock', { id, cost: unlock.cost })
  return `${unlock.name} unlocked!`
}
