import { describe, expect, test } from 'vitest'
import { allShelves, library } from '../../src/library'
import { glide, poseFrom, positionOf, type Pose } from '../../src/scene/glide'
import { RACK_BOX, rackCamera, ROOM, ROOM_CENTRE, ROOM_FOV, roomCamera, SHELF_FOV, shelfCamera } from '../../src/scene/layout'

const ASPECT = 1.6
const room = poseFrom(roomCamera(ASPECT, Math.PI / 4, 0.6, 1), ROOM_CENTRE, ROOM_FOV, 1.4)
const at = (shelf: (typeof allShelves)[number]) => {
  const { position, target } = shelfCamera(shelf, ASPECT, 0)
  return poseFrom(position, target, SHELF_FOV, 2)
}
const front = (rackIndex: number) => {
  const { position, target } = rackCamera(rackIndex, ASPECT)
  return poseFrom(position, target, SHELF_FOV, 2)
}
const steps = (from: Pose, to: Pose) => Array.from({ length: 61 }, (_, i) => glide(from, to, i / 60))

describe.each(allShelves.map((s) => [s.id, s] as const))('walking to %s', (_, shelf) => {
  test('starts where the visitor is and ends in front of the shelf', () => {
    const { position, target } = shelfCamera(shelf, ASPECT, 0)
    expect(positionOf(glide(room, at(shelf), 0)).distanceTo(positionOf(room))).toBeCloseTo(0)
    const end = glide(room, at(shelf), 1)
    expect(positionOf(end).distanceTo(position)).toBeCloseTo(0)
    expect(end.target.distanceTo(target)).toBeCloseTo(0)
  })

  test('keeps the shelf in view and gets closer all the way', () => {
    const goal = at(shelf).target
    const path = steps(room, at(shelf))
    for (const pose of path) expect(pose.target.distanceTo(goal) / pose.span).toBeLessThan(1)
    for (let i = 1; i < path.length; i++) expect(positionOf(path[i]).distanceTo(goal)).toBeLessThanOrEqual(positionOf(path[i - 1]).distanceTo(goal) + 1e-9)
  })
})

test('no walk between shelves and racks goes through a wall or a bookcase', () => {
  const edge = -ROOM.half + RACK_BOX.depth + 0.3
  const places = [...allShelves.map(at), ...library.racks.map((_, i) => front(i))]
  for (const from of places) for (const to of places) {
    for (const pose of steps(from, to)) {
      const { x, y, z } = positionOf(pose)
      expect(Math.min(x, z)).toBeGreaterThan(edge)
      expect(y).toBeGreaterThan(0.3)
    }
  }
})

test('starts and ends gently', () => {
  const to = at(allShelves[0])
  const moved = (a: number, b: number) => positionOf(glide(room, to, a)).distanceTo(positionOf(glide(room, to, b)))
  expect(moved(0, 0.05)).toBeLessThan(0.1 * moved(0.25, 0.3))
  expect(moved(0.95, 1)).toBeLessThan(0.1 * moved(0.5, 0.55))
})
