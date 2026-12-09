import type { CallKind, SaveFile } from '../game/types'
import { frameRect, getSheet } from '../sprites/loader'
import type { Anim } from '../sprites/types'

export const SCENE_W = 64
export const SCENE_H = 48
export const GROUND_Y = 36
export const PET_SIZE = 16

export interface PetView {
  /** Left edge of the pet sprite in scene pixels. */
  x: number
  facing: 1 | -1
  anim: Anim
  /** Animation frame counter (steps at about 3 fps). */
  tick: number
  eating: boolean
}

export const petTop = () => GROUND_Y - PET_SIZE + 3

type Px = [number, number, string]

function pixels(ctx: CanvasRenderingContext2D, ox: number, oy: number, px: Px[]) {
  for (const [x, y, c] of px) {
    ctx.fillStyle = c
    ctx.fillRect(ox + x, oy + y, 1, 1)
  }
}

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

function skyColors(hour: number): [string, string] {
  if (hour >= 7 && hour < 17) return ['#8FD3F4', '#BFE7FA']
  if (hour >= 17 && hour < 20) return ['#F29E6B', '#FFD08A']
  if (hour >= 5 && hour < 7) return ['#9FA6E8', '#F7C1A0']
  return ['#1E1D4A', '#2F2C6B']
}

function drawBackground(ctx: CanvasRenderingContext2D, hour: number) {
  const [top, low] = skyColors(hour)
  rect(ctx, 0, 0, SCENE_W, GROUND_Y, top)
  rect(ctx, 0, 20, SCENE_W, GROUND_Y - 20, low)
  const night = hour < 5 || hour >= 20
  if (night) {
    for (const [x, y] of [[6, 4], [20, 9], [33, 3], [47, 7], [58, 12], [27, 15]]) rect(ctx, x, y, 1, 1, '#FFF3B8')
    pixels(ctx, 52, 2, [
      [1, 0, '#FFF3B8'], [2, 0, '#FFF3B8'], [0, 1, '#FFF3B8'], [1, 1, '#FFF3B8'], [0, 2, '#FFF3B8'],
      [0, 3, '#FFF3B8'], [1, 3, '#FFF3B8'], [1, 4, '#FFF3B8'], [2, 4, '#FFF3B8'], [3, 4, '#FFF3B8'],
      [1, 2, '#FFF3B8'],
    ])
  } else {
    rect(ctx, 8, 6, 10, 3, '#FFFFFF')
    rect(ctx, 10, 4, 5, 2, '#FFFFFF')
    rect(ctx, 42, 10, 8, 2, '#FFFFFF')
    rect(ctx, 44, 9, 4, 1, '#FFFFFF')
  }
  rect(ctx, 0, GROUND_Y, SCENE_W, SCENE_H - GROUND_Y, '#5DBB63')
  rect(ctx, 0, GROUND_Y, SCENE_W, 1, '#4A9E50')
  for (const x of [5, 17, 29, 40, 55]) rect(ctx, x, GROUND_Y + 4 + (x % 3), 2, 1, '#4A9E50')
}

function drawLamp(ctx: CanvasRenderingContext2D, on: boolean) {
  const x = 1
  const y = GROUND_Y - 15
  rect(ctx, x + 1, y, 6, 1, '#3B2F5C')
  rect(ctx, x, y + 1, 8, 3, on ? '#FFE08F' : '#5A5480')
  rect(ctx, x + 3, y + 4, 2, 10, '#3B2F5C')
  rect(ctx, x + 1, y + 14, 6, 2, '#3B2F5C')
}

export const LAMP_BOX = { x: 0, y: GROUND_Y - 16, w: 10, h: 18 }

/** Mess positions along the right side, bottom to top. */
export function messBox(i: number) {
  return { x: 50 + (i % 2) * 7, y: GROUND_Y + 2 - Math.floor(i / 2) * 6 - 4, w: 6, h: 5 }
}

function drawMess(ctx: CanvasRenderingContext2D, i: number, tick: number) {
  const b = messBox(i)
  pixels(ctx, b.x, b.y, [
    [2, 0, '#7A4A2A'], [3, 0, '#7A4A2A'],
    [1, 1, '#8C5A35'], [2, 1, '#8C5A35'], [3, 1, '#A06A42'], [4, 1, '#8C5A35'],
    [0, 2, '#7A4A2A'], [1, 2, '#8C5A35'], [2, 2, '#8C5A35'], [3, 2, '#8C5A35'], [4, 2, '#8C5A35'], [5, 2, '#7A4A2A'],
    [0, 3, '#7A4A2A'], [1, 3, '#7A4A2A'], [2, 3, '#7A4A2A'], [3, 3, '#7A4A2A'], [4, 3, '#7A4A2A'], [5, 3, '#7A4A2A'],
  ])
  if (tick % 2 === 0) rect(ctx, b.x + 1, b.y - 2, 1, 1, '#B9B3DD')
  else rect(ctx, b.x + 4, b.y - 2, 1, 1, '#B9B3DD')
}

const CALL_ICON: Record<CallKind, Px[]> = {
  hunger: [
    [3, 0, '#C9822E'], [2, 1, '#F2B24C'], [3, 1, '#F2B24C'], [4, 1, '#F2B24C'],
    [1, 2, '#F2B24C'], [2, 2, '#F2B24C'], [3, 2, '#F2B24C'], [4, 2, '#F2B24C'], [5, 2, '#F2B24C'],
    [2, 3, '#C9822E'], [3, 3, '#C9822E'], [4, 3, '#C9822E'],
  ],
  vigor: [
    [4, 0, '#FFC94D'], [3, 1, '#FFC94D'], [2, 2, '#FFC94D'], [3, 2, '#FFC94D'], [4, 2, '#FFC94D'],
    [3, 3, '#FFC94D'], [2, 4, '#FFC94D'],
  ],
  lights: [
    [2, 0, '#6C4FB0'], [3, 0, '#6C4FB0'], [1, 1, '#6C4FB0'], [1, 2, '#6C4FB0'], [1, 3, '#6C4FB0'],
    [2, 4, '#6C4FB0'], [3, 4, '#6C4FB0'], [4, 3, '#6C4FB0'],
  ],
}

function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, kind: CallKind, tick: number) {
  const bob = tick % 2
  rect(ctx, x, y - bob, 9, 7, '#FFFFFF')
  rect(ctx, x + 1, y - 1 - bob, 7, 1, '#FFFFFF')
  rect(ctx, x + 1, y + 7 - bob, 7, 1, '#FFFFFF')
  rect(ctx, x + 2, y + 8 - bob, 1, 1, '#FFFFFF')
  pixels(ctx, x + 2, y + 1 - bob, CALL_ICON[kind])
}

function drawSickIcon(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number) {
  const c = tick % 2 ? '#B48CFF' : '#7E5BD6'
  pixels(ctx, x, y, [
    [1, 0, c], [2, 0, c], [0, 1, c], [3, 1, c], [2, 2, c], [1, 3, c], [1, 5, c],
  ])
}

function drawFood(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number) {
  const bites = tick % 3
  rect(ctx, x, y + 1, 4 - bites, 3, '#F2B24C')
  rect(ctx, x, y + 3, 4 - bites, 1, '#C9822E')
}

function drawZ(ctx: CanvasRenderingContext2D, x: number, y: number, c: string) {
  rect(ctx, x, y, 3, 1, c)
  rect(ctx, x + 1, y + 1, 1, 1, c)
  rect(ctx, x, y + 2, 3, 1, c)
}

function drawKeepsake(ctx: CanvasRenderingContext2D, ranAway: boolean, tick: number) {
  const x = 28
  const y = GROUND_Y - 6
  if (ranAway) {
    for (let i = 0; i < 4; i++) rect(ctx, 26 + i * 8, GROUND_Y + 4 + (i % 2) * 2, 2, 1, '#3E7E44')
    return
  }
  const glow = tick % 2 ? '#FFE9A8' : '#FFC94D'
  pixels(ctx, x, y, [
    [3, 0, glow], [2, 1, glow], [3, 1, '#FFF3B8'], [4, 1, glow],
    [1, 2, glow], [2, 2, '#FFF3B8'], [3, 2, '#FFF3B8'], [4, 2, '#FFF3B8'], [5, 2, glow],
    [2, 3, glow], [3, 3, '#FFF3B8'], [4, 3, glow], [3, 4, glow], [3, 5, '#7A4A2A'],
  ])
}

export function drawScene(ctx: CanvasRenderingContext2D, save: SaveFile, view: PetView) {
  const pet = save.pet
  const hour = new Date(save.clock).getHours()
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, SCENE_W, SCENE_H)
  drawBackground(ctx, hour)
  drawLamp(ctx, pet.lightsOn)
  for (let i = 0; i < pet.messes; i++) drawMess(ctx, i, view.tick)

  if (pet.stage === 'gone') {
    drawKeepsake(ctx, pet.ending === 'ranAway', view.tick)
    return
  }

  const sheet = getSheet(pet.form)
  const src = frameRect(sheet, view.anim, view.tick)
  const top = petTop()
  ctx.save()
  if (view.facing === -1) {
    ctx.translate(view.x * 2 + PET_SIZE, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(sheet.image, src.x, src.y, src.w, src.h, view.x, top, PET_SIZE, PET_SIZE)
  ctx.restore()

  if (view.eating) drawFood(ctx, view.facing === 1 ? view.x + PET_SIZE - 2 : view.x - 2, top + 10, view.tick)
  if (pet.sick && !pet.asleep) drawSickIcon(ctx, view.x + PET_SIZE, top, view.tick)

  const call = (['hunger', 'vigor', 'lights'] as CallKind[]).find((k) => pet.calls[k])
  if (call && (pet.lightsOn || call !== 'lights')) drawBubble(ctx, Math.min(SCENE_W - 10, view.x + 12), top - 9, call, view.tick)

  if (!pet.lightsOn) {
    ctx.fillStyle = 'rgba(10, 8, 30, 0.78)'
    ctx.fillRect(0, 0, SCENE_W, SCENE_H)
    drawLamp(ctx, false)
  }
  if (pet.asleep) {
    const c = pet.lightsOn ? '#3B2F5C' : '#FFC94D'
    const z = view.tick % 2
    drawZ(ctx, view.x - 2, top - 1 - z, c)
    drawZ(ctx, view.x - 6, top - 6 + z, c)
  }
}
