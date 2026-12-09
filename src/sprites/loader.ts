import type { FormId } from '../game/types'
import { buildPlaceholderSheet } from './placeholders'
import type { Anim, FrameMap, SpriteSheet } from './types'

/**
 * Loads a form's sprite sheet. Real art goes in public/sprites/<form>.png and
 * public/sprites/<form>.json (Aseprite or Piskel JSON export). When those files
 * are missing, a generated placeholder is used instead.
 */
const cache = new Map<FormId, SpriteSheet>()
const pending = new Map<FormId, Promise<SpriteSheet>>()

async function loadReal(form: FormId): Promise<SpriteSheet | null> {
  const base = `${import.meta.env.BASE_URL}sprites/`
  try {
    const res = await fetch(`${base}${form}.json`)
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null
    const map = (await res.json()) as FrameMap
    const img = new Image()
    img.src = `${base}${map.meta.image.split('/').pop()}`
    await img.decode()
    return { image: img, map }
  } catch {
    return null
  }
}

export function getSheet(form: FormId): SpriteSheet {
  const hit = cache.get(form)
  if (hit) return hit
  const placeholder = buildPlaceholderSheet(form)
  cache.set(form, placeholder)
  if (!pending.has(form)) {
    const p = loadReal(form).then((real) => {
      if (real) cache.set(form, real)
      return real ?? placeholder
    })
    pending.set(form, p)
  }
  return placeholder
}

/** Returns the source rectangle for an animation frame, falling back to idle. */
export function frameRect(sheet: SpriteSheet, anim: Anim, tick: number) {
  const tags = sheet.map.meta.frameTags
  const tag = tags.find((t) => t.name === anim) ?? tags.find((t) => t.name === 'idle') ?? tags[0]
  const len = tag.to - tag.from + 1
  const index = tag.from + (tick % len)
  const entries = Object.values(sheet.map.frames)
  return entries[index]?.frame ?? entries[0].frame
}
