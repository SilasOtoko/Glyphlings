import { useEffect, useRef } from 'react'
import type { SaveFile } from '../game/types'
import { drawScene, LAMP_BOX, messBox, PET_SIZE, petTop, SCENE_H, SCENE_W, type PetView } from '../render/scene'
import type { Anim } from '../sprites/types'

export interface Reaction {
  anim: Anim
  eating: boolean
  key: number
}

interface Props {
  save: SaveFile
  reaction: Reaction | null
  onPetTap: () => void
  onLampTap: () => void
  onSweep: () => void
}

const STEP_MS = 333
const REACTION_MS = 1600

function baseAnim(save: SaveFile, walking: boolean): Anim {
  const pet = save.pet
  if (pet.asleep) return 'sleep'
  if (pet.sick) return 'sick'
  if (Object.keys(pet.calls).length > 0 && pet.lightsOn) return 'refuse'
  return walking ? 'walk' : 'idle'
}

/** The pixel scene: a 64x48 canvas scaled up with crisp pixels. */
export function Scene({ save, reaction, onPetTap, onLampTap, onSweep }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const saveRef = useRef(save)
  const view = useRef<PetView & { target: number; reactUntil: number; reactAnim: Anim; reactEat: boolean }>({
    x: 24, facing: 1, anim: 'idle', tick: 0, eating: false, target: 24, reactUntil: 0, reactAnim: 'idle', reactEat: false,
  })
  const handlers = useRef({ onPetTap, onLampTap, onSweep })
  handlers.current = { onPetTap, onLampTap, onSweep }
  saveRef.current = save

  useEffect(() => {
    if (!reaction) return
    const v = view.current
    v.reactUntil = performance.now() + REACTION_MS
    v.reactAnim = reaction.anim
    v.reactEat = reaction.eating
  }, [reaction])

  useEffect(() => {
    const ctx = canvasRef.current!.getContext('2d')!
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const v = view.current
      const s = saveRef.current
      if (now - last >= STEP_MS) {
        last = now
        v.tick += 1
        const reacting = now < v.reactUntil
        const canWalk = !reacting && !s.pet.asleep && s.pet.lightsOn && s.pet.stage !== 'seed' && !s.pet.sick
        if (canWalk) {
          if (v.x === v.target && Math.random() < 0.15) v.target = 10 + Math.floor(Math.random() * 26)
          if (v.x !== v.target) {
            v.facing = v.target > v.x ? 1 : -1
            v.x += v.facing
          }
        } else if (s.pet.stage === 'seed') {
          v.x = 24
        }
        const walking = canWalk && v.x !== v.target
        v.anim = reacting ? v.reactAnim : baseAnim(s, walking)
        v.eating = reacting && v.reactEat
      }
      drawScene(ctx, s, v)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  // Pointer: tap the pet or lamp, sweep across messes to clean.
  const press = useRef<{ x: number; y: number; moved: number; swept: boolean } | null>(null)
  const toScene = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * SCENE_W, y: ((e.clientY - r.top) / r.height) * SCENE_H }
  }
  const inBox = (p: { x: number; y: number }, b: { x: number; y: number; w: number; h: number }, pad = 2) =>
    p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad

  return (
    <canvas
      ref={canvasRef}
      className="scene"
      width={SCENE_W}
      height={SCENE_H}
      role="img"
      aria-label={`${save.pet.form} in its room${save.pet.messes ? `, ${save.pet.messes} messes` : ''}${save.pet.lightsOn ? '' : ', lights off'}`}
      onPointerDown={(e) => {
        const p = toScene(e)
        press.current = { ...p, moved: 0, swept: false }
        ;(e.target as HTMLCanvasElement).setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const st = press.current
        if (!st) return
        const p = toScene(e)
        st.moved += Math.hypot(p.x - st.x, p.y - st.y)
        st.x = p.x
        st.y = p.y
        const messes = saveRef.current.pet.messes
        if (!st.swept && st.moved > 6 && messes > 0) {
          for (let i = 0; i < messes; i++)
            if (inBox(p, messBox(i), 3)) {
              st.swept = true
              handlers.current.onSweep()
              break
            }
        }
      }}
      onPointerUp={(e) => {
        const st = press.current
        press.current = null
        if (!st || st.moved > 4) return
        const p = toScene(e)
        const v = view.current
        if (inBox(p, { x: v.x, y: petTop(), w: PET_SIZE, h: PET_SIZE })) handlers.current.onPetTap()
        else if (inBox(p, LAMP_BOX)) handlers.current.onLampTap()
      }}
      onPointerCancel={() => (press.current = null)}
    />
  )
}
