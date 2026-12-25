import { useEffect, useMemo, useState } from 'react'
import { shelfById, topicById, type PlacedShelf, type Topic } from './library'

/** What the visitor is looking at. No shelf means the whole room. */
export interface View { shelf?: PlacedShelf; topic?: Topic }

/** The address after # is the only state, so Back works and any book can be linked to. */
export function useView(): [View, (id?: string) => void] {
  const [hash, setHash] = useState(() => location.hash.slice(1))

  useEffect(() => {
    const onChange = () => setHash(location.hash.slice(1))
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [])

  const view = useMemo<View>(() => {
    const topic = topicById(hash)
    return { topic, shelf: shelfById(topic?.shelf ?? hash) }
  }, [hash])

  return [view, go]
}

function go(id = 'room') {
  location.hash = id
}
