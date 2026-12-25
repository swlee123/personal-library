import { useCallback, useEffect, useMemo, useState } from 'react'
import { shelfById, itemById, type PlacedShelf, type Item } from './library'

const ROOM = 'room'

/** What the visitor is looking at. No shelf means the whole room. */
export interface View { shelf?: PlacedShelf; item?: Item }

/** The address after # follows the view, so Back works and any book can be linked to. */
export function useView(): [View, (id?: string) => void] {
  const [place, setPlace] = useState(() => location.hash.slice(1) || ROOM)

  useEffect(() => {
    // A page that embeds the site may clear the address. That must not send the visitor back to the room.
    const onChange = () => {
      if (location.hash.length > 1) setPlace(location.hash.slice(1))
    }
    if (!location.hash) history.replaceState(null, '', `#${ROOM}`)
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [])

  const view = useMemo<View>(() => {
    const item = itemById(place)
    return { item, shelf: shelfById(item?.shelf ?? place) }
  }, [place])

  const go = useCallback((id = ROOM) => {
    setPlace(id)
    location.hash = id
  }, [])
  return [view, go]
}
