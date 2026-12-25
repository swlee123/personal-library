import { Ray } from 'three'
import { describe, expect, test } from 'vitest'
import { allShelves, library, topicsOn } from '../../src/library'
import { arrangeShelf, lookAlong, RACK, RACK_SLOTS, ROOM, roomCamera, shelfCamera, shelfDistance, shelfSlide, type BookPlace } from '../../src/scene/layout'

const inner = RACK.width - RACK.side * 2
const edges = (b: BookPlace) => [b.x - b.thickness / 2, b.x + b.thickness / 2]

describe('arrangeShelf', () => {
  test.each(allShelves.map((s, i) => [s.id, i + 1]))('%s: books stay inside and do not overlap', (id, seed) => {
    const { topics, blanks } = arrangeShelf(id as string, seed as number)
    expect(topics).toHaveLength(topicsOn(id as string).length)
    const placed = [...topics, ...blanks].map(edges).sort((a, b) => a[0] - b[0])
    expect(placed[0][0]).toBeGreaterThanOrEqual(-inner / 2)
    expect(placed.at(-1)![1]).toBeLessThanOrEqual(inner / 2)
    for (let i = 1; i < placed.length; i++) expect(placed[i][0]).toBeGreaterThanOrEqual(placed[i - 1][1])
  })

  test('a crowded shelf still fits', () => {
    const shelf = topicsOn('space')
    const added = Array.from({ length: 40 }, () => shelf[0])
    shelf.push(...added)
    const { topics } = arrangeShelf('space', 1)
    shelf.length -= added.length
    expect(edges(topics.at(-1)!)[1]).toBeLessThanOrEqual(inner / 2 + 1e-6)
  })
})

test('racks on the same wall stand clear of each other, the window and the ends', () => {
  for (const wall of ['back', 'left']) {
    const spans = ROOM.racks.filter((r) => r.wall === wall).map((r) => [r.along - RACK.width / 2, r.along + RACK.width / 2])
    if (wall === 'left') spans.push([ROOM.window.from, ROOM.window.to])
    spans.sort((a, b) => a[0] - b[0])
    for (let i = 1; i < spans.length; i++) expect(spans[i][0]).toBeGreaterThanOrEqual(spans[i - 1][1])
    expect(spans[0][0]).toBeGreaterThan(-ROOM.half)
    expect(spans.at(-1)![1]).toBeLessThan(ROOM.half)
  }
  expect(RACK_SLOTS).toHaveLength(6)
})

test.each([0.45, 1, 1.78, 2.4])('cameras stay on the open side of the walls at width/height %d', (aspect) => {
  for (const shelf of allShelves) {
    const { position } = shelfCamera(shelf, aspect, -shelfSlide(aspect))
    expect(Math.min(position.x, position.z)).toBeGreaterThan(-ROOM.half)
  }
  const above = roomCamera(aspect, Math.PI / 4, 0.6, 1)
  expect(Math.min(above.x, above.z)).toBeGreaterThan(ROOM.half)
  expect(shelfDistance(aspect)).toBeLessThanOrEqual(3)
})

test.each(allShelves.map((s) => [s.id, s] as const))('looking from above at %s finds that shelf', (id, shelf) => {
  const from = roomCamera(1.6, Math.PI / 4, 0.6, 1)
  const { target } = shelfCamera(shelf, 1.6, 0)
  const ray = new Ray(from, target.clone().sub(from).normalize())
  expect(lookAlong(ray).shelf?.id).toBe(id)
})

test('looking at the open floor finds no shelf', () => {
  const from = roomCamera(1.6, Math.PI / 4, 0.6, 1)
  const { point, shelf } = lookAlong(new Ray(from, from.clone().multiplyScalar(-1).normalize()))
  expect(shelf).toBeUndefined()
  expect(point.y).toBeCloseTo(0)
})

test('every topic sits on a shelf that exists', () => {
  expect(allShelves.flatMap((s) => topicsOn(s.id))).toHaveLength(library.topics.length)
})
