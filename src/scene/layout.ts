import { Box3, Euler, Vector3, type Ray } from 'three'
import { allShelves, itemsOn, shelfById, type Item, type Kind, type PlacedShelf } from '../library'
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

/** One shelf up close, in room coordinates. */
export function shelfCamera(shelf: PlacedShelf, aspect: number, slide: number) {
  const slot = RACK_SLOTS[shelf.rackIndex]
  const turn = new Euler(0, slot.rotation, 0)
  const y = shelfFloor(shelf.shelfIndex) + RACK.shelfHeight * 0.36
  const target = new Vector3(slide, y, RACK.depth).applyEuler(turn).add(slot.position)
  const position = new Vector3(slide, y + 0.12, RACK.depth + shelfDistance(aspect)).applyEuler(turn).add(slot.position)
  return { position, target }
}

/** Room above a rack for the page's title, and below it for the buttons. */
const ABOVE_RACK = 0.4
const BELOW_RACK = 0.8
const BESIDE_RACK = 0.08
const RACK_LIFT = 0.07

/** Whole rack view, in rack coordinates. */
function rackEye(aspect: number) {
  const span = Math.max((RACK_BOX.height + ABOVE_RACK + BELOW_RACK) / 2, (RACK.width / 2 + BESIDE_RACK) / aspect)
  const target = new Vector3(0, (RACK_BOX.height + ABOVE_RACK - BELOW_RACK) / 2, RACK.depth)
  const position = new Vector3(0, Math.sin(RACK_LIFT), Math.cos(RACK_LIFT)).multiplyScalar(span / tan).add(target)
  return { position, target }
}

export function rackCamera(rackIndex: number, aspect: number) {
  const slot = RACK_SLOTS[rackIndex]
  const turn = new Euler(0, slot.rotation, 0)
  const { position, target } = rackEye(aspect)
  return { position: position.applyEuler(turn).add(slot.position), target: target.applyEuler(turn).add(slot.position) }
}

/** Where something taken off a shelf is held up to the visitor, in that shelf's coordinates. */
export function readingSpot(aspect: number, shelfIndex: number, closeUp: boolean) {
  if (closeUp) return { y: RACK.shelfHeight * 0.36 + 0.12, z: RACK.depth + shelfDistance(aspect) - 1.1 }
  const { position, target } = rackEye(aspect)
  const spot = target.sub(position).setLength(1.1).add(position)
  return { y: spot.y - shelfFloor(shelfIndex), z: spot.z }
}

export const ROOM_FOV = 20
const roomTan = Math.tan((ROOM_FOV * Math.PI) / 360)
export const ROOM_CENTRE = new Vector3(0, 1.45, 0)

/** The whole room from above its open corner. */
export function roomCamera(aspect: number, turn: number, lift: number, zoom: number) {
  const distance = Math.max(6.7 / roomTan, 7 / (roomTan * aspect)) / zoom
  return new Vector3(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)).multiplyScalar(distance).add(ROOM_CENTRE)
}

/** `width` is the room something takes along its shelf. For things that face forward that is not their thickness. */
export interface Place { x: number; width: number; thickness: number; height: number; depth: number; lean: number; seed: number }
export interface ItemPlace extends Place { item: Item; z: number; faceOut: boolean }

type Range = [from: number, to: number]
interface Form {
  /** Shown cover first, leaning back, like magazines on a stand. */
  faceOut?: boolean
  thickness: Range
  height: Range
  depth: number
  /** Extra room beside it, for a record peeking out of its sleeve. */
  peek?: number
  blank: { thickness: Range; height: Range; depth: number }
}

const FORMS: Record<Kind, Form> = {
  book: { thickness: [0.1, 0.19], height: [0.57, 0.66], depth: 0.31, blank: { thickness: [0.045, 0.095], height: [0.42, 0.56], depth: 0.25 } },
  article: { faceOut: true, thickness: [0.016, 0.016], height: [0.6, 0.6], depth: 0.44, blank: { thickness: [0.012, 0.026], height: [0.5, 0.57], depth: 0.3 } },
  video: { thickness: [0.115, 0.115], height: [0.56, 0.56], depth: 0.31, blank: { thickness: [0.075, 0.085], height: [0.5, 0.5], depth: 0.27 } },
  podcast: { faceOut: true, thickness: [0.02, 0.02], height: [0.54, 0.54], depth: 0.54, peek: 0.13, blank: { thickness: [0.011, 0.018], height: [0.52, 0.53], depth: 0.33 } },
  repo: { thickness: [0.17, 0.17], height: [0.62, 0.62], depth: 0.32, blank: { thickness: [0.1, 0.13], height: [0.55, 0.55], depth: 0.27 } },
}
/** How far things that face forward lean back. */
export const LEAN_BACK = 0.13
const LONGEST = 900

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
 * Lines up a shelf: the items spread out, with plain unlabelled things between them.
 * The plain ones stand for items still to come, and give way as items are added.
 */
export function arrangeShelf(shelfId: string, seed: number): { items: ItemPlace[]; blanks: Place[] } {
  const rand = random(seed * 977)
  const between = ([from, to]: Range) => from + rand() * (to - from)
  const inner = RACK.width - RACK.side * 2 - 0.06
  const { faceOut = false, thickness, height, depth, peek = 0, blank } = FORMS[shelfById(shelfId)!.rack.kind]
  const list = itemsOn(shelfId)

  const real = list.map((item, i) => {
    const thick = thickness[0] + (Math.min(LONGEST, item.minutes ?? 0) / LONGEST) * (thickness[1] - thickness[0])
    const tall = between(height)
    return {
      item, faceOut, depth, thickness: thick, height: tall, width: faceOut ? depth + peek : thick, lean: 0, seed: rand(), x: 0,
      // On a crowded shelf, things that face forward overlap, so each stands a little behind the one before.
      z: faceOut ? BOOK_FRONT - (Math.sin(LEAN_BACK) * tall) / 2 - 0.02 - (i / Math.max(6, list.length)) * 0.15 : BOOK_FRONT - depth / 2,
    }
  })
  const total = real.reduce((sum, b) => sum + b.width + GAP, 0)
  if (total > inner) {
    // Covers overlap, and only the last one shows in full. Spines get thinner instead.
    const covered = (inner - depth - peek) / (real.length - 1) - GAP
    const squeeze = (inner - real.length * GAP) / (total - real.length * GAP)
    real.forEach((b, i) => {
      if (!faceOut) b.thickness = b.width *= squeeze
      else if (i < real.length - 1) b.width = covered
    })
  }
  const wanted = Math.min(inner, total)

  const blanks: Place[] = []
  const run = Math.max(0, inner - wanted) / (real.length + 1)
  let x = -inner / 2
  const fill = (end: number) => {
    // Leave the odd gap, so the shelf looks used.
    if (rand() < 0.45) x += 0.05 + rand() * 0.07
    while (true) {
      const width = between(blank.thickness)
      if (x + width > end) break
      blanks.push({ x: x + width / 2, width, thickness: width, height: between(blank.height), depth: blank.depth, lean: 0, seed: rand() })
      x += width + GAP * Math.min(1, width / 0.045)
    }
    const last = blanks.at(-1)
    if (last && end - x > 0.035 && x - last.x < 0.1) last.lean = -Math.min(0.14, (end - x) / last.height)
    x = end
  }
  for (const b of real) {
    fill(x + run)
    b.x = x + (faceOut ? depth : b.width) / 2
    x += b.width + GAP
  }
  fill(inner / 2)
  return { items: real, blanks }
}
