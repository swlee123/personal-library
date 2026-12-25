import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { allShelves, library, shelfById, topicById, topicsOn } from './library'
import { Catalogue } from './ui/Catalogue'
import { OpenBook } from './ui/OpenBook'
import { useView } from './useView'

// The spines are painted with this font, so it has to be there before the room is built.
const Scene = lazy(async () => {
  const fonts = Promise.all(['500', '700'].map((w) => document.fonts.load(`${w} 40px Alegreya`))).catch(() => {})
  const [scene, { loadAssets }] = await Promise.all([import('./scene/Scene'), import('./scene/assets')])
  await Promise.all([fonts, loadAssets()])
  return scene
})

/** Shows the plain list instead when the room can't be downloaded or drawn. */
class RoomGuard extends Component<{ children: ReactNode; onFail: () => void }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

const hasWebGL = (() => {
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
  const [canDraw3D, setCanDraw3D] = useState(hasWebGL)
  const still = useReducedMotion()
  const { shelf, topic } = view

  const onFail = useCallback(() => setCanDraw3D(false), [])
  const onReady = useCallback(() => setReady(true), [])
  const pick = useCallback((id?: string) => {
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
  }, [topic, shelf, ready, still, canDraw3D])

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
        <p>The 3D room can’t be shown here, so this is everything on the shelves.</p>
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
      <RoomGuard onFail={onFail}>
        <Suspense>
          <Scene view={view} hovered={hovered} still={still} onHover={setHovered} onPick={pick} onReady={onReady} />
        </Suspense>
      </RoomGuard>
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
        <footer className={shelf ? 'close-up' : ''}>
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
                : 'Click a shelf, or scroll in on it, to walk up to it. Drag to turn the room.'}
            </p>
          )}
        </footer>
      )}
      {book}
    </main>
  )
}
