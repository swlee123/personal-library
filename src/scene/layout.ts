import { Box3, Euler, Vector3, type Ray } from 'three'
import { allShelves, minutesOf, topicsOn, type PlacedShelf, type Topic } from '../library'
import room from './room.json'

/** All sizes are in metres. scripts/build_room.py models the room from the same numbers. */
export const ROOM = room
export const { rack: RACK, window: WINDOW, fire: FIRE } = room
export const RACK_TOP = RACK.base + RACK.shelfHeight * 3
export const BOOK_FRONT = RACK.depth - 0.035

/** Racks fill these places in order, nearest the fire first. */
export const RACK_SLOTS = room.racks.map(({ wall, along }) =>
  wall === 'back'
    ? { position: new Vector3(along, 0, -room.half + 0.02), rotation: 0 }
    : { position: new Vector3(-room.half + 0.02, 0, along), rotation: Math.PI / 2 },
)

export const shelfFloor = (shelfIndex: number) => RACK.base + (2 - shelfIndex) * RACK.shelfHeight

/** A whole bookcase, sign and cupboard included. */
export const RACK_BOX = { height: RACK_TOP + 0.3, depth: RACK.depth + 0.05 }

/** The shelf at a height. The sign counts as the top shelf and the cupboard as the bottom one. */
export function shelfAtHeight(rackIndex: number, y: number) {
  const row = Math.min(2, Math.max(0, 2 - Math.floor((y - RACK.base) / RACK.shelfHeight)))
  return allShelves.find((s) => s.rackIndex === rackIndex && s.shelfIndex === row)
}

/** What a line of sight meets first: a bookcase, or else the floor. */
export function lookAlong(ray: Ray) {
  let nearest = Infinity
  let point = new Vector3()
  let rackIndex = -1
  RACK_SLOTS.forEach(({ position, rotation }, i) => {
    const turn = new Euler(0, rotation, 0)
    const box = new Box3().setFromPoints([
      new Vector3(-RACK.width / 2, 0, 0).applyEuler(turn).add(position),
      new Vector3(RACK.width / 2, RACK_BOX.height, RACK_BOX.depth).applyEuler(turn).add(position),
    ])
    const hit = ray.intersectBox(box, new Vector3())
    if (hit && hit.distanceTo(ray.origin) < nearest) {
      nearest = hit.distanceTo(ray.origin)
      point = hit
      rackIndex = i
    }
  })
  if (rackIndex >= 0) return { point, shelf: shelfAtHeight(rackIndex, point.y) }
  return { point: ray.origin.clone().addScaledVector(ray.direction, -ray.origin.y / ray.direction.y) }
}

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

export const ROOM_FOV = 20
const roomTan = Math.tan((ROOM_FOV * Math.PI) / 360)
export const ROOM_CENTRE = new Vector3(0, 1.45, 0)

/** The whole room from above its open corner. */
export function roomCamera(aspect: number, turn: number, lift: number, zoom: number) {
  const distance = Math.max(6.7 / roomTan, 7 / (roomTan * aspect)) / zoom
  return new Vector3(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)).multiplyScalar(distance).add(ROOM_CENTRE)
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
