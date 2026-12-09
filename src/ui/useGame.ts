import { useCallback, useEffect, useRef, useState } from 'react'
import { reduce } from '../game/actions'
import { createSave } from '../game/state'
import { sync, type AwaySummary } from '../game/step'
import type { Action, ActionResult, PlayStyle, SaveFile } from '../game/types'
import * as store from '../save/saveStore'

const AUTOSAVE_MS = 60_000

/**
 * Owns the save: catch-up on load and on return to the tab, a one-second logic
 * tick that always works from timestamps, and saving after every action, every
 * minute, and when the page is hidden.
 */
export function useGame() {
  const [save, setSave] = useState<SaveFile | null>(() => store.load())
  const [away, setAway] = useState<AwaySummary | null>(null)
  const ref = useRef(save)

  const commit = useCallback((next: SaveFile | null, persist = false) => {
    ref.current = next
    setSave(next)
    if (persist && next) store.save(next)
  }, [])

  const syncNow = useCallback(
    (persist = false) => {
      const current = ref.current
      if (!current) return null
      const result = sync(current, Date.now())
      if (result.away && result.away.awayMin >= 2) setAway(result.away)
      commit(result.save, persist || !!result.away)
      return result.save
    },
    [commit],
  )

  useEffect(() => {
    syncNow(true)
    const tick = window.setInterval(() => syncNow(), 1000)
    const autosave = window.setInterval(() => ref.current && store.save(ref.current), AUTOSAVE_MS)
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') ref.current && store.save(ref.current)
      else syncNow(true)
    }
    const onHide = () => ref.current && store.save(ref.current)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onHide)
    return () => {
      window.clearInterval(tick)
      window.clearInterval(autosave)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onHide)
    }
  }, [syncNow])

  const dispatch = useCallback(
    (action: Action): ActionResult | null => {
      const current = syncNow()
      if (!current) return null
      const result = reduce(current, action)
      commit(result.save, true)
      return result
    },
    [commit, syncNow],
  )

  const startSave = useCallback(
    (style: PlayStyle) => {
      const next = createSave(style)
      next.settings.devSpeed = ref.current?.settings.devSpeed ?? 1
      commit(next, true)
    },
    [commit],
  )

  const setDevSpeed = useCallback(
    (devSpeed: number) => {
      const current = syncNow()
      if (!current) return
      commit({ ...current, settings: { ...current.settings, devSpeed } }, true)
    },
    [commit, syncNow],
  )

  const deleteSave = useCallback(() => {
    store.clear()
    commit(null)
  }, [commit])

  return { save, away, clearAway: () => setAway(null), dispatch, startSave, setDevSpeed, deleteSave }
}
