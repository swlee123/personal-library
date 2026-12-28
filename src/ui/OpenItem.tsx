import { useEffect, useRef } from 'react'
import { formatDate, formatMinutes, library, relatedTo, shelfById, siteOf, type Item, type Kind, type PlacedShelf } from '../library'

const WORDS: Record<Kind, { name: string; by: string; link: string; length: string }> = {
  book: { name: 'Book', by: 'by', link: 'See it on', length: 'to read' },
  article: { name: 'Article', by: 'from', link: 'Read it on', length: 'to read' },
  video: { name: 'Video', by: 'by', link: 'Watch it on', length: 'to watch' },
  podcast: { name: 'Podcast', by: 'by', link: 'Listen on', length: 'to listen to' },
  repo: { name: 'GitHub repo', by: 'by', link: 'Open it on', length: 'to read' },
}

interface Props { item: Item; shelf: PlacedShelf; onClose: () => void; previous?: Item; next?: Item; onPick: (id: string) => void }

export function OpenItem({ item, shelf, onClose, previous, next, onPick }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const words = WORDS[shelf.rack.kind]
  const related = relatedTo(item)

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref} className="book" tabIndex={-1} aria-labelledby="book-title" style={{ '--cloth': shelf.rack.color } as React.CSSProperties}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
    >
      <article className="spread">
        <div className="page left">
          <p className="where">{words.name}, {shelf.name.toLowerCase()}</p>
          <h2 id="book-title">{item.title}</h2>
          <p className="by">{words.by} {item.by}</p>
          <p className="summary">{item.summary}</p>
          {item.note && <blockquote>{item.note}</blockquote>}
          {item.url && <a className="source" href={item.url} target="_blank" rel="noreferrer">{words.link} {siteOf(item.url)}</a>}
          <p className="added">
            {item.minutes && `About ${formatMinutes(item.minutes)} ${words.length}. `}Added on {formatDate(item.addedAt)}{library.sample && ' (sample)'}
          </p>
        </div>
        <div className="page right">
          <h3>What I learned</h3>
          <ul className="points">{item.points.map((p) => <li key={p}>{p}</li>)}</ul>
          {related.length > 0 && (
            <>
              <h3>Also in the library</h3>
              <ul className="related">
                {related.map((other) => (
                  <li key={other.id}>
                    <button onClick={() => onPick(other.id)}>{other.title}</button>
                    <span>{WORDS[shelfById(other.shelf)!.rack.kind].name} {WORDS[shelfById(other.shelf)!.rack.kind].by} {other.by}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {item.tags.length > 0 && <p className="tags">{item.tags.map((t) => <span key={t}>{t}</span>)}</p>}
        </div>
        <button className="close" onClick={onClose}>Put back</button>
      </article>
      <nav className="turn" aria-label="On the same shelf">
        {previous ? <button onClick={() => onPick(previous.id)}>‹ {previous.title}</button> : <span />}
        {next ? <button onClick={() => onPick(next.id)}>{next.title} ›</button> : <span />}
      </nav>
    </dialog>
  )
}
