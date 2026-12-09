import { useEffect, useRef } from 'react'
import type { FormId } from '../game/types'
import { frameRect, getSheet } from '../sprites/loader'
import type { Anim } from '../sprites/types'

interface Props {
  form: FormId
  anim?: Anim
  size?: number
  flip?: boolean
  label?: string
}

/** A single animated sprite, for menus and overlays. */
export function SpriteCanvas({ form, anim = 'idle', size = 64, flip = false, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    let tick = 0
    const draw = () => {
      const sheet = getSheet(form)
      const src = frameRect(sheet, anim, tick++)
      ctx.imageSmoothingEnabled = false
      ctx.clearRect(0, 0, 16, 16)
      ctx.save()
      if (flip) {
        ctx.translate(16, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(sheet.image, src.x, src.y, src.w, src.h, 0, 0, 16, 16)
      ctx.restore()
    }
    draw()
    const id = window.setInterval(draw, 333)
    return () => window.clearInterval(id)
  }, [form, anim, flip])
  return (
    <canvas
      ref={ref}
      width={16}
      height={16}
      className="sprite"
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  )
}
