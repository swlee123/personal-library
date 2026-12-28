import { PerspectiveCamera, Ray, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import sample from '../../content/sample_library.json'
import { allShelves, fillShelves, itemsOn, library } from '../../src/library'
import { arrangeShelf, lookAlong, RACK, RACK_BOX, RACK_SLOTS, rackCamera, ROOM, roomCamera, SHELF_FOV, shelfCamera, shelfDistance, shelfSlide, type ItemPlace, type Place } from '../../src/scene/layout'

fillShelves(sample)
const inner = RACK.width - RACK.side * 2
const edges = (b: Place | ItemPlace) => {
  const left = b.x - ('faceOut' in b && b.faceOut ? b.depth : b.width) / 2
  return [left, left + b.width]
}

describe('arrangeShelf', () => {
  test.each(allShelves.map((s, i) => [s.id, i + 1]))('%s: things stay inside and do not overlap', (id, seed) => {
    const { items, blanks } = arrangeShelf(id as string, seed as number)
    expect(items).toHaveLength(itemsOn(id as string).length)
    const placed = [...items, ...blanks].map(edges).sort((a, b) => a[0] - b[0])
    expect(placed[0][0]).toBeGreaterThanOrEqual(-inner / 2)
    expect(placed.at(-1)![1]).toBeLessThanOrEqual(inner / 2)
    for (let i = 1; i < placed.length; i++) expect(placed[i][0]).toBeGreaterThanOrEqual(placed[i - 1][1])
  })

  test.each(library.racks.map((r) => [r.kind, r.shelves[0].id]))('a crowded %s shelf still fits', (_, id) => {
    const shelf = itemsOn(id)
    const added = Array.from({ length: 40 }, () => shelf[0])
    shelf.push(...added)
    const { items } = arrangeShelf(id, 1)
    shelf.length -= added.length
    const last = items.at(-1)!
    expect(last.x + (last.faceOut ? last.depth : last.thickness) / 2).toBeLessThanOrEqual(inner / 2 + 1e-6)
    expect(Math.min(...items.map((i) => i.z - i.thickness / 2))).toBeGreaterThan(0)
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
  expect(RACK_SLOTS).toHaveLength(5)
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

describe.each(library.racks.map((r, i) => [r.id, i] as const))('standing in front of %s', (_, index) => {
  test.each([0.45, 0.6, 1, 1.78, 2.4])('the whole rack is in view at width/height %d', (aspect) => {
    const { position, target } = rackCamera(index, aspect)
    const camera = new PerspectiveCamera(SHELF_FOV, aspect)
    camera.position.copy(position)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    const { position: at, rotation } = RACK_SLOTS[index]
    for (const x of [-RACK.width / 2, RACK.width / 2]) for (const y of [0, RACK_BOX.height]) {
      const corner = new Vector3(x, y, RACK_BOX.depth).applyAxisAngle(new Vector3(0, 1, 0), rotation).add(at).project(camera)
      expect(Math.abs(corner.x)).toBeLessThan(1)
      expect(Math.abs(corner.y)).toBeLessThan(1)
    }
  })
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

test('every item sits on a shelf that exists', () => {
  expect(allShelves.flatMap((s) => itemsOn(s.id))).toHaveLength(library.items.length)
})
