import type { SaveFile } from '../game/types'
import { migrate } from './migrations'

export const SAVE_KEY = 'glyphlings.save.v1'
/** Events kept in localStorage. Older ones move to IndexedDB in a later phase. */
export const MAX_EVENTS = 20_000

/** JSON can't hold Infinity, so the seed's idle timers are stored as null. */
function replacer(_key: string, value: unknown) {
  return value === Infinity ? null : value
}

export function serialize(save: SaveFile): string {
  return JSON.stringify(save, replacer)
}

export function deserialize(text: string): SaveFile | null {
  try {
    const raw = JSON.parse(text)
    return migrate(raw)
  } catch {
    return null
  }
}

/** localStorage can be missing or throw (private modes, sandboxed frames). */
function defaultStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function load(storage: Storage | null = defaultStorage()): SaveFile | null {
  try {
    const text = storage?.getItem(SAVE_KEY)
    return text ? deserialize(text) : null
  } catch {
    return null
  }
}

export function save(state: SaveFile, storage: Storage | null = defaultStorage()): void {
  if (state.events.length > MAX_EVENTS) state = { ...state, events: state.events.slice(-MAX_EVENTS) }
  try {
    storage?.setItem(SAVE_KEY, serialize(state))
  } catch (err) {
    console.warn('Glyphlings: could not save', err)
  }
}

export function clear(storage: Storage | null = defaultStorage()): void {
  try {
    storage?.removeItem(SAVE_KEY)
  } catch {
    /* nothing to clear */
  }
}
