import { Euler, Vector3 } from 'three'
import { minutesOf, topicsOn, type PlacedShelf, type Topic } from '../library'

/** All sizes are in metres. The fire is on the back wall, at negative z. */
export const ROOM = { halfWidth: 4.6, back: -4, front: 7.6, height: 4.4 }
export const RACK = { width: 2.3, depth: 0.42, base: 0.72, shelfHeight: 0.84, board: 0.05, side: 0.07 }
export const RACK_TOP = RACK.base + RACK.shelfHeight * 3

const wallX = ROOM.halfWidth
/** Racks fill these places in order, nearest the fire first. */
export const RACK_SLOTS = [
  { position: new Vector3(-2.86, 0, ROOM.back), rotation: 0 },
  { position: new Vector3(2.86, 0, ROOM.back), rotation: 0 },
  { position: new Vector3(-wallX, 0, -2.2), rotation: Math.PI / 2 },
  { position: new Vector3(wallX, 0, -2.2), rotation: -Math.PI / 2 },
  { position: new Vector3(-wallX, 0, 2.2), rotation: Math.PI / 2 },
  { position: new Vector3(wallX, 0, 2.2), rotation: -Math.PI / 2 },
]

export const shelfFloor = (shelfIndex: number) => RACK.base + (2 - shelfIndex) * RACK.shelfHeight

export const SHELF_FOV = 42
const tan = Math.tan((SHELF_FOV * Math.PI) / 360)

/** How far back to stand so that a shelf fits. Tall phones see part of it and drag along. */
export function shelfDistance(aspect: number) {
  const toFitWidth = (RACK.width * 0.54) / (tan * aspect)
  return Math.min(3, Math.max(1.55, toFitWidth))
}

/** How far the view may slide along a shelf before leaving it. */
export function shelfSlide(aspect: number) {
  return Math.max(0, RACK.width / 2 - shelfDistance(aspect) * tan * aspect)
}

/** Shelf view, in rack coordinates turned into room coordinates. */
export function shelfCamera(shelf: PlacedShelf, aspect: number, slide: number) {
  const slot = RACK_SLOTS[shelf.rackIndex]
  const turn = new Euler(0, slot.rotation, 0)
  const y = shelfFloor(shelf.shelfIndex) + RACK.shelfHeight * 0.36
  const target = new Vector3(slide, y, RACK.depth).applyEuler(turn).add(slot.position)
  const position = new Vector3(slide, y + 0.12, RACK.depth + shelfDistance(aspect)).applyEuler(turn).add(slot.position)
  return { position, target }
}

export interface BookPlace { x: number; thickness: number; height: number; depth: number; lean: number; seed: number }
export interface TopicPlace extends BookPlace { topic: Topic }

/** Repeatable random numbers, so the shelves look the same on every visit. */
export function random(seed: number) {
  let s = seed + 0x6d2b79f5
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const GAP = 0.006

/**
 * Lines up a shelf: the topics spread out, with plain unlabelled volumes between them.
 * The plain ones stand for topics still to come, and give way as topics are added.
 */
export function arrangeShelf(shelfId: string, seed: number): { topics: TopicPlace[]; blanks: BookPlace[] } {
  const rand = random(seed * 977)
  const inner = RACK.width - RACK.side * 2 - 0.06
  const list = topicsOn(shelfId)
  const real = list.map((topic) => ({
    topic,
    thickness: Math.min(0.2, 0.095 + minutesOf(topic) * 0.0017),
    height: 0.57 + rand() * 0.09,
    depth: 0.31,
    lean: 0,
    seed: rand(),
    x: 0,
  }))
  const paper = real.reduce((sum, b) => sum + b.thickness, 0)
  const squeeze = Math.min(1, (inner - real.length * GAP) / paper)
  for (const b of real) b.thickness *= squeeze
  const wanted = paper * squeeze + real.length * GAP

  const blanks: BookPlace[] = []
  const run = Math.max(0, inner - wanted) / (real.length + 1)
  let x = -inner / 2
  const fill = (end: number) => {
    // Leave the odd gap, so the shelf looks used.
    if (rand() < 0.45) x += 0.05 + rand() * 0.07
    while (true) {
      const thickness = 0.045 + rand() * 0.05
      if (x + thickness > end) break
      blanks.push({ x: x + thickness / 2, thickness, height: 0.42 + rand() * 0.14, depth: 0.25, lean: 0, seed: rand() })
      x += thickness + GAP
    }
    const last = blanks.at(-1)
    if (last && end - x > 0.035 && x - last.x < 0.1) last.lean = -Math.min(0.14, (end - x) / last.height)
    x = end
  }
  for (const b of real) {
    fill(x + run)
    b.x = x + b.thickness / 2
    x += b.thickness + GAP
  }
  fill(inner / 2)
  return { topics: real, blanks }
}
