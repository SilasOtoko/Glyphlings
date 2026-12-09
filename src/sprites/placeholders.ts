import type { FormId } from '../game/types'
import { ANIMS, FRAME_SIZE, FRAMES_PER_ANIM, type Anim, type SpriteSheet, type FrameMap } from './types'

/**
 * Generated placeholder art. Each form is drawn from simple shapes into a 16x16
 * grid, outlined automatically, then given per-animation faces and offsets.
 * The output is a PNG-style sheet plus an Aseprite-style frame map, the same
 * format Josiah's final art will use.
 */

type Grid = (string | null)[][]

const S = FRAME_SIZE
const OUTLINE = '#2A2140'

interface FormArt {
  body: (g: Grid) => void
  eyes: [number, number, number] // left x, right x, y
  mouthY: number
}

const blank = (): Grid => Array.from({ length: S }, () => Array<string | null>(S).fill(null))

function set(g: Grid, x: number, y: number, c: string) {
  if (x >= 0 && y >= 0 && x < S && y < S) g[y][x] = c
}

function rect(g: Grid, x: number, y: number, w: number, h: number, c: string) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(g, i, j, c)
}

function ellipse(g: Grid, cx: number, cy: number, rx: number, ry: number, c: string) {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - cx) / rx
      const dy = (y + 0.5 - cy) / ry
      if (dx * dx + dy * dy <= 1) set(g, x, y, c)
    }
}

function outline(g: Grid): Grid {
  const out = g.map((r) => r.slice())
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      if (g[y][x]) continue
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx])
      if (near) out[y][x] = OUTLINE
    }
  return out
}

const ART: Record<FormId, FormArt> = {
  egg: {
    body: (g) => {
      ellipse(g, 8, 9.5, 4.5, 5.5, '#FFF4DC')
      ellipse(g, 6.5, 7, 1.5, 2, '#FFFFFF')
      ellipse(g, 9.5, 6.5, 1.2, 1, '#7FD4C1')
      ellipse(g, 6, 11.5, 1.2, 1, '#FF9A8B')
      ellipse(g, 10, 12, 1.5, 1.2, '#FFC94D')
      rect(g, 4, 10, 1, 1, '#7FD4C1')
    },
    eyes: [-1, -1, -1],
    mouthY: -1,
  },
  blip: {
    body: (g) => {
      ellipse(g, 8, 10.5, 4.5, 4, '#FFE27A')
      ellipse(g, 7, 9.5, 2, 1.5, '#FFF3B8')
      rect(g, 8, 4, 1, 2, '#FFC94D')
      set(g, 7, 3, '#FFC94D')
      set(g, 9, 3, '#FFC94D')
    },
    eyes: [6, 9, 10],
    mouthY: 12,
  },
  sprigling: {
    body: (g) => {
      ellipse(g, 8, 10.5, 5, 4.5, '#9BE3A3')
      rect(g, 7, 3, 2, 3, '#3E8E47')
      ellipse(g, 5, 3.5, 2.5, 1.5, '#5BB85F')
      ellipse(g, 11, 3.5, 2.5, 1.5, '#5BB85F')
    },
    eyes: [6, 9, 10],
    mouthY: 12,
  },
  smudgel: {
    body: (g) => {
      ellipse(g, 8, 10, 5.5, 4.5, '#6C4FB0')
      ellipse(g, 6.5, 8.5, 2, 1.5, '#8E74D1')
      rect(g, 4, 13, 2, 2, '#6C4FB0')
      rect(g, 10, 13, 1, 2, '#6C4FB0')
      rect(g, 7, 5, 2, 1, '#6C4FB0')
    },
    eyes: [6, 9, 9],
    mouthY: 11,
  },
  lumoth: {
    body: (g) => {
      ellipse(g, 3.5, 8, 3, 4.5, '#FFE9A8')
      ellipse(g, 12.5, 8, 3, 4.5, '#FFE9A8')
      ellipse(g, 3.5, 8, 1.5, 2, '#FFC94D')
      ellipse(g, 12.5, 8, 1.5, 2, '#FFC94D')
      ellipse(g, 8, 9.5, 3, 5, '#F4F1FF')
      set(g, 6, 2, '#F4F1FF')
      set(g, 10, 2, '#F4F1FF')
      set(g, 7, 3, '#F4F1FF')
      set(g, 9, 3, '#F4F1FF')
    },
    eyes: [7, 9, 8],
    mouthY: 11,
  },
  bramblet: {
    body: (g) => {
      ellipse(g, 8, 9.5, 6, 5.5, '#4F8F3A')
      ellipse(g, 6, 7.5, 2.5, 2, '#6FB255')
      rect(g, 6, 14, 1, 2, '#7A4A2A')
      rect(g, 9, 14, 1, 2, '#7A4A2A')
      for (const [x, y] of [[2, 6], [14, 7], [4, 3], [12, 3], [8, 3]]) set(g, x, y, '#C9E86A')
    },
    eyes: [6, 9, 9],
    mouthY: 11,
  },
  clatterhorn: {
    body: (g) => {
      ellipse(g, 8, 10, 6.5, 4.5, '#4C6FA8')
      rect(g, 2, 9, 12, 1, '#35507E')
      ellipse(g, 7, 8, 3, 1.5, '#7E9FD6')
      rect(g, 7, 2, 2, 4, '#C9D4E8')
      set(g, 6, 2, '#C9D4E8')
      rect(g, 3, 14, 2, 1, '#35507E')
      rect(g, 11, 14, 2, 1, '#35507E')
    },
    eyes: [5, 10, 11],
    mouthY: 13,
  },
  goopa: {
    body: (g) => {
      ellipse(g, 8, 11.5, 7, 3.5, '#9ADB6A')
      ellipse(g, 8, 9, 4, 3, '#9ADB6A')
      ellipse(g, 6, 8.5, 1.5, 1, '#C8F0A2')
      set(g, 2, 14, '#9ADB6A')
      set(g, 14, 13, '#9ADB6A')
    },
    eyes: [6, 9, 10],
    mouthY: 12,
  },
}

const EYE = '#1B1530'
const BLUSH = '#FF9A8B'

function face(g: Grid, art: FormArt, anim: Anim, frame: number) {
  const [lx, rx, ey] = art.eyes
  if (lx < 0) return
  const my = art.mouthY
  const mx = Math.round((lx + rx) / 2)
  switch (anim) {
    case 'sleep':
      set(g, lx, ey, EYE); set(g, lx + 1, ey, EYE)
      set(g, rx, ey, EYE); set(g, rx + 1, ey, EYE)
      break
    case 'happy':
      set(g, lx, ey, EYE); set(g, lx + 1, ey - 1, EYE)
      set(g, rx, ey - 1, EYE); set(g, rx + 1, ey, EYE)
      set(g, mx, my, EYE); set(g, mx + 1, my, EYE)
      set(g, lx - 1, my, BLUSH); set(g, rx + 2, my, BLUSH)
      break
    case 'refuse':
      set(g, lx, ey - 1, EYE); set(g, lx + 1, ey, EYE)
      set(g, rx, ey, EYE); set(g, rx + 1, ey - 1, EYE)
      set(g, mx, my, EYE); set(g, mx + 1, my, EYE)
      break
    case 'sick':
      set(g, lx, ey, EYE); set(g, lx + 1, ey + 1, EYE)
      set(g, rx, ey + 1, EYE); set(g, rx + 1, ey, EYE)
      set(g, mx, my + (frame ? 0 : 0), '#4A6B3A')
      break
    case 'eat':
      set(g, lx, ey, EYE); set(g, rx, ey, EYE)
      if (frame === 0) rect(g, mx, my, 2, 1, EYE)
      else set(g, mx, my, EYE)
      break
    default: {
      const look = anim === 'walk' ? (frame === 0 ? 0 : 1) : 0
      rect(g, lx + look, ey, 1, 2, EYE)
      rect(g, rx + look, ey, 1, 2, EYE)
      set(g, mx, my, EYE)
    }
  }
}

function shifted(g: Grid, dx: number, dy: number): Grid {
  const out = blank()
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (g[y][x]) set(out, x + dx, y + dy, g[y][x]!)
  return out
}

function tint(g: Grid, color: string, amount: number): Grid {
  const [tr, tg, tb] = hex(color)
  return g.map((row) =>
    row.map((c) => {
      if (!c || c === OUTLINE || c === EYE) return c
      const [r, gg, b] = hex(c)
      const m = (a: number, t: number) => Math.round(a + (t - a) * amount)
      return `rgb(${m(r, tr)},${m(gg, tg)},${m(b, tb)})`
    }),
  )
}

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function drawFrame(form: FormId, anim: Anim, frame: number): Grid {
  const art = ART[form]
  let g = blank()
  art.body(g)
  face(g, art, anim, frame)
  if (anim === 'sick') g = tint(g, '#9DB38A', 0.45)
  g = outline(g)
  const offsets: Record<Anim, [number, number][]> = {
    idle: [[0, 0], [0, 1]],
    walk: [[0, 0], [0, 1]],
    eat: [[0, 0], [0, 1]],
    happy: [[0, 0], [0, -2]],
    refuse: [[-1, 0], [1, 0]],
    sick: [[0, 1], [0, 1]],
    sleep: [[0, 1], [0, 1]],
  }
  if (form === 'egg') offsets.idle = [[-1, 0], [1, 0]]
  const [dx, dy] = offsets[anim][frame]
  return shifted(g, dx, dy)
}

/** Builds the sheet for one form: one row, all animations in ANIMS order. */
export function buildPlaceholderSheet(form: FormId): SpriteSheet {
  const count = ANIMS.length * FRAMES_PER_ANIM
  const canvas = document.createElement('canvas')
  canvas.width = S * count
  canvas.height = S
  const ctx = canvas.getContext('2d')!
  const map: FrameMap = {
    frames: {},
    meta: { image: `${form}.png`, size: { w: canvas.width, h: S }, frameTags: [] },
  }
  let i = 0
  for (const anim of ANIMS) {
    map.meta.frameTags.push({ name: anim, from: i, to: i + FRAMES_PER_ANIM - 1 })
    for (let f = 0; f < FRAMES_PER_ANIM; f++, i++) {
      const g = drawFrame(form, anim, f)
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const c = g[y][x]
          if (!c) continue
          ctx.fillStyle = c
          ctx.fillRect(i * S + x, y, 1, 1)
        }
      map.frames[`${anim} ${f}`] = { frame: { x: i * S, y: 0, w: S, h: S }, duration: 333 }
    }
  }
  return { image: canvas, map }
}
