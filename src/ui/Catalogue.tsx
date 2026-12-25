import { useMemo, useState } from 'react'
import { library, topicsOn, type Topic } from '../library'

const matches = (topic: Topic, words: string[]) => {
  const text = [topic.title, topic.summary, ...topic.points, ...topic.tags].join(' ').toLowerCase()
  return words.every((w) => text.includes(w))
}

/** Every book as a plain list. Also the whole site on devices that can't draw 3D. */
export function Catalogue({ onPick }: { onPick: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const racks = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return library.racks
      .map((rack) => ({
        rack,
        shelves: rack.shelves
          .map((shelf) => ({ shelf, topics: topicsOn(shelf.id).filter((t) => matches(t, words)) }))
          .filter((s) => s.topics.length),
      }))
      .filter((r) => r.shelves.length)
  }, [query])

  return (
    <div className="catalogue">
      <label htmlFor="search">Find a book</label>
      <input id="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try tides or books" autoComplete="off" />
      {racks.length === 0 && <p>No book mentions “{query}”.</p>}
      {racks.map(({ rack, shelves }) => (
        <section key={rack.id} style={{ '--cloth': rack.color } as React.CSSProperties}>
          <h3>{rack.name}</h3>
          {shelves.map(({ shelf, topics }) => (
            <div key={shelf.id} className="entry">
              <button className="shelf-name" onClick={() => onPick(shelf.id)}>{shelf.name}</button>
              <ul>{topics.map((t) => <li key={t.id}><button onClick={() => onPick(t.id)}>{t.title}</button></li>)}</ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
