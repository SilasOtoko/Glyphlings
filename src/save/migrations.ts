import type { SaveFile } from '../game/types'

const INFINITE_TIMERS = ['hungerTimer', 'vigorTimer', 'poopTimer'] as const

/**
 * Brings any stored save up to the current version. Add a case per version
 * bump so saves from old builds still load.
 */
export function migrate(raw: unknown): SaveFile | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Record<string, unknown>
  switch (data.version) {
    case 1:
      break
    default:
      return null
  }
  const save = data as unknown as SaveFile
  for (const key of INFINITE_TIMERS) {
    if (save.pet[key] === null) save.pet[key] = Infinity
  }
  return save
}
