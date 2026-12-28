import racks from './racks.json'
import room from './scene/room.json'

export type Kind = 'book' | 'article' | 'video' | 'podcast' | 'repo'

export interface Item {
  id: string
  shelf: string
  title: string
  /** Author, channel, magazine, host or GitHub owner. */
  by: string
  url?: string | null
  /** YYYY-MM-DD */
  addedAt: string
  /** Reading, watching or listening time. More minutes make a thicker book. */
  minutes?: number | null
  summary: string
  points: string[]
  note?: string | null
  /** Items that share a tag point to each other, across categories. */
  tags: string[]
  /** An example, which the pages say. */
  sample?: boolean
}

export interface Shelf { id: string; name: string }
/** Each rack holds one category, and its kind decides what the things on it look like. */
export interface Rack { id: string; name: string; kind: Kind; color: string; shelves: Shelf[] }

/** Racks are fixed with the room. The items come from the database when the page opens. */
export const library = { racks: racks as Rack[], items: [] as Item[] }

const itemsById = new Map<string, Item>()
const itemsByShelf = new Map<string, Item[]>()

/** Has to run before the room is drawn. */
export function fillShelves(items: Item[]) {
  library.items = items
  itemsById.clear()
  itemsByShelf.clear()
  for (const item of items) {
    itemsById.set(item.id, item)
    itemsByShelf.set(item.shelf, [...(itemsByShelf.get(item.shelf) ?? []), item])
  }
}

/** Every shelf, with where it sits in the room. */
export const allShelves = library.racks.flatMap((rack, rackIndex) =>
  rack.shelves.map((shelf, shelfIndex) => ({ ...shelf, rack, rackIndex, shelfIndex })),
)
export type PlacedShelf = (typeof allShelves)[number]

export const itemById = (id: string) => itemsById.get(id)
export const itemsOn = (shelfId: string) => itemsByShelf.get(shelfId) ?? []
export const shelfById = (id: string) => allShelves.find((s) => s.id === id)
export const rackById = (id: string) => library.racks.find((r) => r.id === id)

const place = (rack: Rack) => room.racks[library.racks.indexOf(rack)]
/** From left to right as they stand in the room, up the left wall and along the back. */
const racksInOrder = library.racks.toSorted((a, b) =>
  place(a).wall === place(b).wall
    ? (place(a).wall === 'left' ? place(b).along - place(a).along : place(a).along - place(b).along)
    : place(a).wall === 'left' ? -1 : 1,
)

/** The rack to the right of this one, or to the left with a step of -1. The ends join up. */
export const rackBeside = (rack: Rack, step: 1 | -1) =>
  racksInOrder[(racksInOrder.indexOf(rack) + step + racksInOrder.length) % racksInOrder.length]

/** The items that share most tags with this one. */
export function relatedTo(item: Item, most = 3) {
  const shared = (other: Item) => other.tags.filter((t) => item.tags.includes(t)).length
  return library.items
    .filter((other) => other !== item && shared(other) > 0)
    .sort((a, b) => shared(b) - shared(a))
    .slice(0, most)
}

const SITES: Record<string, string> = {
  'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'bilibili.com': 'Bilibili', 'b23.tv': 'Bilibili', 'github.com': 'GitHub',
  'arxiv.org': 'arXiv', 'podcasts.apple.com': 'Apple Podcasts', 'open.spotify.com': 'Spotify',
}

export function siteOf(url: string) {
  const host = new URL(url).hostname.replace(/^(www|m)\./, '')
  return SITES[host] ?? host
}

export function formatDate(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })
}

export const formatMinutes = (minutes: number) => (minutes < 90 ? `${minutes} minutes` : `${Math.round(minutes / 60)} hours`)
