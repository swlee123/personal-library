import { describe, expect, test } from 'vitest'
import { allShelves, library, topicsOn } from '../../src/library'
import { arrangeShelf, RACK, shelfCamera, shelfDistance, shelfSlide, type BookPlace } from '../../src/scene/layout'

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

test('the camera stays inside the room on phones and wide screens', () => {
  for (const aspect of [0.45, 1, 1.78, 2.4]) {
    for (const shelf of allShelves) {
      const { position } = shelfCamera(shelf, aspect, shelfSlide(aspect))
      expect(Math.abs(position.x)).toBeLessThan(4.6)
    }
    expect(shelfDistance(aspect)).toBeLessThanOrEqual(3)
  }
})

test('every topic sits on a shelf that exists', () => {
  expect(allShelves.flatMap((s) => topicsOn(s.id))).toHaveLength(library.topics.length)
})
