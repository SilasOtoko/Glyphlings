export const FRAME_SIZE = 16
export const FRAMES_PER_ANIM = 2
export const ANIMS = ['idle', 'walk', 'eat', 'happy', 'refuse', 'sick', 'sleep'] as const
export type Anim = (typeof ANIMS)[number]

/** Aseprite / Piskel "hash" JSON export: frames keyed "<tag> <n>", plus frameTags. */
export interface FrameMap {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number }; duration?: number }>
  meta: {
    image: string
    size: { w: number; h: number }
    frameTags: { name: string; from: number; to: number }[]
  }
}

export interface SpriteSheet {
  image: CanvasImageSource
  map: FrameMap
}
