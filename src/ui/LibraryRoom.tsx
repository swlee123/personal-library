import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { itemById, itemsOn, library, rackBeside, rackById, shelfById } from '../library'
import { walkSeconds } from '../scene/motion'
import { Catalogue } from './Catalogue'
import { OpenItem } from './OpenItem'
import { idBeside, useView } from '../useView'

// The spines are painted with this font, so it has to be there before the room is built.
const Scene = lazy(async () => {
  const fonts = Promise.all(['500', '700'].map((w) => document.fonts.load(`${w} 40px Alegreya`))).catch(() => {})
  const [scene, { loadAssets }] = await Promise.all([import('../scene/Scene'), import('../scene/assets')])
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

export function LibraryRoom() {
  const [view, go] = useView()
  const [hovered, setHovered] = useState<string>()
  const [ready, setReady] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [opened, setOpened] = useState<string>()
  const [canDraw3D, setCanDraw3D] = useState(hasWebGL)
  const still = useReducedMotion()
  const { rack, shelf, item } = view

  const onFail = useCallback(() => setCanDraw3D(false), [])
  const onReady = useCallback(() => setReady(true), [])
  const pick = useCallback((id?: string) => {
    setListOpen(false)
    setHovered(undefined)
    go(id)
  }, [go])

  // Let the thing leave its shelf before its pages appear.
  const lastView = useRef(view)
  useEffect(() => {
    const before = lastView.current
    const walked = before.rack !== rack || before.shelf?.id !== shelf?.id
    lastView.current = view
    setOpened(undefined)
    if (!item || (canDraw3D && !ready)) return
    const timer = setTimeout(() => setOpened(item.id), still || !canDraw3D ? 0 : walked ? walkSeconds(before, view) * 1000 + 100 : 1050)
    return () => clearTimeout(timer)
  }, [view, rack, shelf, item, ready, still, canDraw3D])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (item || e.target instanceof HTMLInputElement) return
      if (e.key === 'Escape') {
        if (listOpen) setListOpen(false)
        else if (rack) go(shelf && rack.id)
      } else if (rack && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        go(idBeside(view, e.key === 'ArrowRight' ? 1 : -1))
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [view, rack, shelf, item, listOpen, go])

  const home = shelf ?? shelfById(item?.shelf ?? '')
  const neighbours = home ? itemsOn(home.id) : []
  const at = item ? neighbours.indexOf(item) : -1
  const pages = item && home && opened === item.id && (
    <OpenItem
      key={item.id} item={item} shelf={home} previous={neighbours[at - 1]} next={neighbours[at + 1]}
      onPick={pick} onClose={() => go(shelf?.id ?? home.rack.id)}
    />
  )
  const sample = library.items.some((i) => i.sample) && <p className="sample">Sample items, to show how it works</p>

  if (!canDraw3D) {
    return (
      <main className="library plain">
        <h1>Personal library</h1>
        <p>The 3D room can’t be shown here, so this is everything on the shelves.</p>
        {sample}
        <Catalogue onPick={pick} />
        {pages}
      </main>
    )
  }

  const pointedRack = hovered ? rackById(hovered) : undefined
  const pointedItem = hovered ? itemById(hovered) : undefined

  return (
    <main className="library room">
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
        <nav>
          <a href="/">Home</a>
        <button aria-expanded={listOpen} aria-controls="list" onClick={() => setListOpen(!listOpen)}>
          {listOpen ? 'Close list' : 'Full list'}
        </button>
        </nav>
      </header>

      {listOpen && <aside id="list"><Catalogue onPick={pick} /></aside>}

      {ready && !item && (
        <footer className={rack ? 'close-up' : ''}>
          {rack ? (
            <>
              <div className="steps">
                <button onClick={() => go(shelf && rack.id)}>{shelf ? 'Whole bookcase' : 'Back to the room'}</button>
                <button aria-label={`Previous category, ${rackBeside(rack, -1).name}`} onClick={() => go(idBeside(view, -1))}>‹</button>
                <h2>{rack.name}{shelf && <small>{shelf.name}</small>}</h2>
                <button aria-label={`Next category, ${rackBeside(rack, 1).name}`} onClick={() => go(idBeside(view, 1))}>›</button>
              </div>
              {shelf ? (
                <ul className="titles" style={{ '--cloth': rack.color } as React.CSSProperties}>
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
              ) : (
                <p className="tip">
                  {pointedItem ? <strong>{pointedItem.title}</strong> : 'Swipe left or right for the next category. Click anything to open it.'}
                </p>
              )}
            </>
          ) : (
            <p className="hint">
              {pointedRack ? <strong>{pointedRack.name}</strong> : 'Click a bookcase, or scroll in on it, to walk up to it. Drag to turn the room.'}
            </p>
          )}
        </footer>
      )}
      {pages}
    </main>
  )
}
