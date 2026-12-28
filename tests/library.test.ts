import { expect, test } from 'vitest'
import sample from '../content/sample_library.json'
import { fillShelves, formatMinutes, itemById, library, rackBeside, relatedTo, siteOf } from '../src/library'

fillShelves(sample)

test.each([
  ['https://www.youtube.com/watch?v=x', 'YouTube'],
  ['https://m.bilibili.com/video/x', 'Bilibili'],
  ['https://github.com/a/b', 'GitHub'],
  ['https://www.quantamagazine.org/x', 'quantamagazine.org'],
])('%s is on %s', (url, name) => {
  expect(siteOf(url)).toBe(name)
})

test('related items share a tag, across categories, and never include the item itself', () => {
  const item = itemById('attention-is-all-you-need')!
  const related = relatedTo(item)
  expect(related.map((i) => i.id)).toContain('nanogpt')
  expect(related).not.toContain(item)
  expect(related.every((i) => i.tags.some((t) => item.tags.includes(t)))).toBe(true)
})

test('long times are told in hours', () => {
  expect(formatMinutes(45)).toBe('45 minutes')
  expect(formatMinutes(720)).toBe('12 hours')
})

test('the five categories each have a rack', () => {
  expect(library.racks.map((r) => r.kind).sort()).toEqual(['article', 'book', 'podcast', 'repo', 'video'])
})

test('stepping to the right visits every category as they stand along the walls, and comes back round', () => {
  const visited = [library.racks[0]]
  while (visited.length <= library.racks.length) visited.push(rackBeside(visited.at(-1)!, 1))
  expect(visited.map((r) => r.id)).toEqual(['books', 'videos', 'repos', 'podcasts', 'articles', 'books'])
  expect(rackBeside(library.racks[0], -1).id).toBe('articles')
})
