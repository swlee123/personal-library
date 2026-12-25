import data from '../content/library.json'

export type ItemKind = 'article' | 'link' | 'screenshot' | 'video' | 'podcast'

export interface SavedItem {
  kind: ItemKind
  title: string
  source: string
  url?: string
  /** YYYY-MM-DD */
  savedAt: string
  /** Reading, watching or listening time. More minutes make a thicker book. */
  minutes: number
}

export interface Topic {
  id: string
  shelf: string
  title: string
  summary: string
  points: string[]
  note?: string
  tags: string[]
  items: SavedItem[]
}

export interface Shelf { id: string; name: string }
export interface Rack { id: string; name: string; color: string; shelves: Shelf[] }

export interface Library {
  /** True while the shelves hold example topics. The site then says so. */
  sample?: boolean
  racks: Rack[]
  topics: Topic[]
}

export const library = data as Library

const topicsById = new Map(library.topics.map((t) => [t.id, t]))
const topicsByShelf = new Map<string, Topic[]>()
for (const topic of library.topics) {
  topicsByShelf.set(topic.shelf, [...(topicsByShelf.get(topic.shelf) ?? []), topic])
}

/** Every shelf in walking order, with where it sits in the room. */
export const allShelves = library.racks.flatMap((rack, rackIndex) =>
  rack.shelves.map((shelf, shelfIndex) => ({ ...shelf, rack, rackIndex, shelfIndex })),
)
export type PlacedShelf = (typeof allShelves)[number]

export const topicById = (id: string) => topicsById.get(id)
export const topicsOn = (shelfId: string) => topicsByShelf.get(shelfId) ?? []
export const shelfById = (id: string) => allShelves.find((s) => s.id === id)
export const minutesOf = (topic: Topic) => topic.items.reduce((sum, i) => sum + i.minutes, 0)
export const lastReadOf = (topic: Topic) => topic.items.map((i) => i.savedAt).sort().at(-1) ?? ''

export function formatDate(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })
}
