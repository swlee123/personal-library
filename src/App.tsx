import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { allShelves, library, itemById, itemsOn, shelfById, type PlacedShelf } from './library'
import { WALK_SECONDS } from './scene/motion'
import { Catalogue } from './ui/Catalogue'
import { OpenItem } from './ui/OpenItem'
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
  const { shelf, item } = view

  const onFail = useCallback(() => setCanDraw3D(false), [])
  const onReady = useCallback(() => setReady(true), [])
  const pick = useCallback((id?: string) => {
    setListOpen(false)
    setHovered(undefined)
    go(id)
  }, [go])

  // Let the thing leave its shelf before its pages appear.
  const lastShelf = useRef(shelf?.id)
  useEffect(() => {
    const walked = lastShelf.current !== shelf?.id
    lastShelf.current = shelf?.id
    setOpened(undefined)
    if (!item || (canDraw3D && !ready)) return
    const timer = setTimeout(() => setOpened(item.id), still || !canDraw3D ? 0 : walked ? WALK_SECONDS * 1000 + 100 : 1050)
    return () => clearTimeout(timer)
  }, [item, shelf, ready, still, canDraw3D])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (item || e.target instanceof HTMLInputElement) return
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
  }, [shelf, item, listOpen, go])

  const neighbours = shelf ? itemsOn(shelf.id) : []
  const at = item ? neighbours.indexOf(item) : -1
  const pages = item && shelf && opened === item.id && (
    <OpenItem
      key={item.id} item={item} shelf={shelf} previous={neighbours[at - 1]} next={neighbours[at + 1]}
      onPick={pick} onClose={() => go(shelf.id)}
    />
  )
  const sample = library.sample && <p className="sample">Sample items, to show how it works</p>

  if (!canDraw3D) {
    return (
      <main className="plain">
        <h1>Personal library</h1>
        <p>The 3D room can’t be shown here, so this is everything on the shelves.</p>
        {sample}
        <Catalogue onPick={pick} />
        {pages}
      </main>
    )
  }

  const pointed = hovered ? (shelfById(hovered) ?? itemById(hovered)) : undefined
  const neighbour = (step: number) => allShelves[(allShelves.indexOf(shelf!) + step + allShelves.length) % allShelves.length]

  const nameOf = (s: PlacedShelf) => `${s.rack.name} on ${s.name.toLowerCase()}`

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
          {listOpen ? 'Close list' : 'Full list'}
        </button>
      </header>

      {listOpen && <aside id="list"><Catalogue onPick={pick} /></aside>}

      {ready && !item && (
        <footer className={shelf ? 'close-up' : ''}>
          {shelf ? (
            <>
              <div className="steps">
                <button onClick={() => go()}>Back to the room</button>
                <button aria-label={`Previous shelf, ${nameOf(neighbour(-1))}`} onClick={() => go(neighbour(-1).id)}>‹</button>
                <h2>{shelf.rack.name}<small>{shelf.name}</small></h2>
                <button aria-label={`Next shelf, ${nameOf(neighbour(1))}`} onClick={() => go(neighbour(1).id)}>›</button>
              </div>
              <ul className="titles" style={{ '--cloth': shelf.rack.color } as React.CSSProperties}>
                {neighbours.map((i) => (
                  <li key={i.id}>
                    <button
                      className={hovered === i.id ? 'on' : ''} onClick={() => pick(i.id)}
                      onFocus={() => setHovered(i.id)} onBlur={() => setHovered(undefined)}
                      onPointerEnter={() => setHovered(i.id)} onPointerLeave={() => setHovered(undefined)}
                    >
                      {i.title}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="hint">
              {pointed && 'rack' in pointed
                ? <><strong>{pointed.rack.name}</strong> on {pointed.name.toLowerCase()}</>
                : 'Click a shelf, or scroll in on it, to walk up to it. Drag to turn the room.'}
            </p>
          )}
        </footer>
      )}
      {pages}
    </main>
  )
}
