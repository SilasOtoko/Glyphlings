import type { SaveFile } from '../game/types'

const INFINITE_TIMERS = ['hungerTimer', 'vigorTimer', 'poopTimer', 'stageLengthMin'] as const

type Raw = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** v1 to v2: pets start as eggs, not seeds. */
function v1to2(save: Raw): Raw {
  const egg = (v: unknown) => (v === 'seed' ? 'egg' : v)
  const pet = save.pet
  pet.form = egg(pet.form)
  pet.stage = egg(pet.stage)
  pet.eggAt = pet.eggAt ?? pet.plantedAt
  delete pet.plantedAt
  save.discovered = (save.discovered ?? []).map(egg)
  for (const e of save.events ?? []) {
    if (e.kind === 'plant') e.kind = 'newEgg'
    if (e.data?.form) e.data.form = egg(e.data.form)
    if (e.data?.from) e.data.from = egg(e.data.from)
    if (e.kind === 'insight' && e.data?.reason === 'discovered seed') e.data.reason = 'discovered egg'
  }
  save.version = 2
  return save
}

/**
 * Brings any stored save up to the current version. Add a step per version
 * bump so saves from old builds still load.
 */
export function migrate(raw: unknown): SaveFile | null {
  if (!raw || typeof raw !== 'object') return null
  let data = raw as Raw
  if (data.version === 1) data = v1to2(data)
  if (data.version !== 2) return null
  data.goalsDone = data.goalsDone ?? []
  data.unlocks = data.unlocks ?? []
  const save = data as SaveFile
  for (const key of INFINITE_TIMERS) {
    if (save.pet[key] === null) save.pet[key] = Infinity
  }
  return save
}
