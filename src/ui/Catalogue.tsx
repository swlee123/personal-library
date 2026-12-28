import { useMemo, useState } from 'react'
import { library, itemsOn, type Item } from '../library'

const matches = (item: Item, words: string[]) => {
  const text = [item.title, item.by, item.summary, ...item.points, ...item.tags].join(' ').toLowerCase()
  return words.every((w) => text.includes(w))
}

/** Everything on the shelves as a plain list. Also the whole site on devices that can't draw 3D. */
export function Catalogue({ onPick }: { onPick: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const racks = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return library.racks
      .map((rack) => ({
        rack,
        shelves: rack.shelves
          .map((shelf) => ({ shelf, items: itemsOn(shelf.id).filter((i) => matches(i, words)) }))
          .filter((s) => s.items.length),
      }))
      .filter((r) => r.shelves.length)
  }, [query])

  return (
    <div className="catalogue">
      <label htmlFor="search">Find something</label>
      <input id="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try design or 3Blue1Brown" autoComplete="off" />
      {racks.length === 0 && <p>Nothing here mentions “{query}”.</p>}
      {racks.map(({ rack, shelves }) => (
        <section key={rack.id} style={{ '--cloth': rack.color } as React.CSSProperties}>
          <h3>{rack.name}</h3>
          {shelves.map(({ shelf, items }) => (
            <div key={shelf.id} className="entry">
              <button className="shelf-name" onClick={() => onPick(shelf.id)}>{shelf.name}</button>
              <ul>{items.map((i) => <li key={i.id}><button onClick={() => onPick(i.id)}>{i.title}</button></li>)}</ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
