import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { allShelves, library, shelfById, topicById, topicsOn } from './library'
import { Catalogue } from './ui/Catalogue'
import { OpenBook } from './ui/OpenBook'
import { useView } from './useView'

// The spines are painted with this font, so it has to be there before the room is built.
const Scene = lazy(async () => {
  await Promise.all(['500', '700'].map((w) => document.fonts.load(`${w} 40px Alegreya`))).catch(() => {})
  return import('./scene/Scene')
})

const canDraw3D = (() => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
})()

function useReducedMotion() {
  const [query] = useState(() => matchMedia('(prefers-reduced-motion: reduce)'))
  const [still, setStill] = useState(query.matches)
  useEffect(() => {
    const onChange = () => setStill(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [query])
  return still
}

export function App() {
  const [view, go] = useView()
  const [hovered, setHovered] = useState<string>()
  const [ready, setReady] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [opened, setOpened] = useState<string>()
  const still = useReducedMotion()
  const { shelf, topic } = view

  const onReady = useCallback(() => setReady(true), [])
  const pick = useCallback((id: string) => {
    setListOpen(false)
    setHovered(undefined)
    go(id)
  }, [go])

  // Let the book leave its shelf before its pages appear.
  const lastShelf = useRef(shelf?.id)
  useEffect(() => {
    const walked = lastShelf.current !== shelf?.id
    lastShelf.current = shelf?.id
    setOpened(undefined)
    if (!topic || (canDraw3D && !ready)) return
    const timer = setTimeout(() => setOpened(topic.id), still || !canDraw3D ? 0 : walked ? 1500 : 1050)
    return () => clearTimeout(timer)
  }, [topic, shelf, ready, still])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (topic || e.target instanceof HTMLInputElement) return
      if (e.key === 'Escape') {
        if (listOpen) setListOpen(false)
        else if (shelf) go()
      } else if (shelf && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const at = allShelves.indexOf(shelf) + (e.key === 'ArrowRight' ? 1 : -1)
        go(allShelves[(at + allShelves.length) % allShelves.length].id)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [shelf, topic, listOpen, go])

  const books = shelf ? topicsOn(shelf.id) : []
  const at = topic ? books.indexOf(topic) : -1
  const book = topic && shelf && opened === topic.id && (
    <OpenBook
      key={topic.id} topic={topic} shelf={shelf} previous={books[at - 1]} next={books[at + 1]}
      onPick={pick} onClose={() => go(shelf.id)}
    />
  )
  const sample = library.sample && <p className="sample">Sample books, to show how it works</p>

  if (!canDraw3D) {
    return (
      <main className="plain">
        <h1>Personal library</h1>
        <p>This browser can’t draw the 3D room, so here is everything on the shelves.</p>
        {sample}
        <Catalogue onPick={pick} />
        {book}
      </main>
    )
  }

  const pointed = hovered ? (shelfById(hovered) ?? topicById(hovered)) : undefined
  const neighbour = (step: number) => allShelves[(allShelves.indexOf(shelf!) + step + allShelves.length) % allShelves.length]

  return (
    <main className="room">
      <Suspense>
        <Scene view={view} hovered={hovered} still={still} onHover={setHovered} onPick={pick} onReady={onReady} />
      </Suspense>
      <div className={ready ? 'loading done' : 'loading'} role="status">{ready ? '' : 'Lighting the fire…'}</div>

      <header>
        <div>
          <h1>Personal library</h1>
          {sample}
        </div>
        <button aria-expanded={listOpen} aria-controls="list" onClick={() => setListOpen(!listOpen)}>
          {listOpen ? 'Close list' : 'All books'}
        </button>
      </header>

      {listOpen && <aside id="list"><Catalogue onPick={pick} /></aside>}

      {ready && !topic && (
        <footer>
          {shelf ? (
            <>
              <div className="steps">
                <button onClick={() => go()}>Back to the room</button>
                <button aria-label={`Previous shelf, ${neighbour(-1).name}`} onClick={() => go(neighbour(-1).id)}>‹</button>
                <h2>{shelf.name}<small>{shelf.rack.name}</small></h2>
                <button aria-label={`Next shelf, ${neighbour(1).name}`} onClick={() => go(neighbour(1).id)}>›</button>
              </div>
              <ul className="titles" style={{ '--cloth': shelf.rack.color } as React.CSSProperties}>
                {books.map((b) => (
                  <li key={b.id}>
                    <button
                      className={hovered === b.id ? 'on' : ''} onClick={() => pick(b.id)}
                      onFocus={() => setHovered(b.id)} onBlur={() => setHovered(undefined)}
                      onPointerEnter={() => setHovered(b.id)} onPointerLeave={() => setHovered(undefined)}
                    >
                      {b.title}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="hint">
              {pointed && 'rack' in pointed
                ? <><strong>{pointed.name}</strong> in {pointed.rack.name}</>
                : 'Click a shelf to walk up to it. Drag to look around.'}
            </p>
          )}
        </footer>
      )}
      {book}
    </main>
  )
}
