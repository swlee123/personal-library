import { useEffect, useRef } from 'react'
import { formatDate, lastReadOf, library, minutesOf, type PlacedShelf, type Topic } from '../library'

const KIND_NAMES = { article: 'Article', link: 'Link', screenshot: 'Screenshot', video: 'Video', podcast: 'Podcast' }

interface Props { topic: Topic; shelf: PlacedShelf; onClose: () => void; previous?: Topic; next?: Topic; onPick: (id: string) => void }

export function OpenBook({ topic, shelf, onClose, previous, next, onPick }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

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
          <p className="where">{shelf.rack.name}, {shelf.name.toLowerCase()}</p>
          <h2 id="book-title">{topic.title}</h2>
          <p className="summary">{topic.summary}</p>
          {topic.note && <blockquote>{topic.note}</blockquote>}
          <p className="read">
            {minutesOf(topic)} minutes of reading, last on {formatDate(lastReadOf(topic))}{library.sample && ' (sample)'}
          </p>
        </div>
        <div className="page right">
          <h3>What I learned</h3>
          <ul className="points">{topic.points.map((p) => <li key={p}>{p}</li>)}</ul>
          <h3>Where it came from</h3>
          <ul className="items">
            {topic.items.map((item) => (
              <li key={item.title}>
                {item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a> : <strong>{item.title}</strong>}
                <span>{KIND_NAMES[item.kind]} from {item.source}, {item.minutes} min</span>
              </li>
            ))}
          </ul>
          {topic.tags.length > 0 && <p className="tags">{topic.tags.map((t) => <span key={t}>{t}</span>)}</p>}
        </div>
        <button className="close" onClick={onClose}>Put back</button>
      </article>
      <nav className="turn" aria-label="Books on this shelf">
        {previous ? <button onClick={() => onPick(previous.id)}>‹ {previous.title}</button> : <span />}
        {next ? <button onClick={() => onPick(next.id)}>{next.title} ›</button> : <span />}
      </nav>
    </dialog>
  )
}
