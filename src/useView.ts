import { useCallback, useEffect, useState } from 'react'
import { itemById, rackBeside, rackById, shelfById, type Item, type PlacedShelf, type Rack } from './library'

const ROOM = 'room'

/** What the visitor is looking at: the whole room, a whole rack, or one shelf of it up close. */
export interface View { rack?: Rack; shelf?: PlacedShelf; item?: Item }

/** Where a step to the right leads, or to the left with -1: the next rack, seen from just as close. */
export function idBeside({ rack, shelf }: View, step: 1 | -1) {
  if (!rack) return undefined
  const next = rackBeside(rack, step)
  return shelf ? next.shelves[shelf.shelfIndex]?.id ?? next.id : next.id
}

interface Place { id: string; view: View }

function placeFor(id: string, before?: View): Place {
  const item = itemById(id)
  const home = shelfById(item?.shelf ?? id)
  if (!item) return { id, view: { rack: home?.rack ?? rackById(id), shelf: home } }
  // Opening something does not change how close the visitor stands.
  return { id, view: { item, rack: home?.rack, shelf: before?.shelf && before.rack === home?.rack ? home : undefined } }
}

/** The address after # follows the view, so Back works and anything can be linked to. */
export function useView(): [View, (id?: string) => void] {
  const [place, setPlace] = useState(() => placeFor(location.hash.slice(1) || ROOM))
  const move = useCallback((id: string) => setPlace((now) => (now.id === id ? now : placeFor(id, now.view))), [])

  useEffect(() => {
    // A page that embeds the site may clear the address. That must not send the visitor back to the room.
    const onChange = () => {
      if (location.hash.length > 1) move(location.hash.slice(1))
    }
    if (!location.hash) history.replaceState(null, '', `#${ROOM}`)
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [move])

  const go = useCallback((id = ROOM) => {
    move(id)
    location.hash = id
  }, [move])
  return [place.view, go]
}
