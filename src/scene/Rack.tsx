import type { ThreeEvent } from '@react-three/fiber'
import { memo, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, InstancedMesh, Object3D } from 'three'
import type { Item, Kind, Rack as RackData } from '../library'
import { arrangeShelf, BOOK_FRONT, RACK, RACK_BOX, RACK_SLOTS, RACK_TOP, shelfAtHeight, shelfFloor, type Place } from './layout'
import { bookMaterial, glowMaterial, shelfLight, type ShelfLight } from './lit'
import { shapes } from './shapes'
import { PAPER, ShelfItem } from './ShelfItem'
import { signTexture } from './textures'

const { width: W, depth: D, shelfHeight, board } = RACK

export interface RackProps {
  rack: RackData
  index: number
  /** The shelf being looked at, if it is on this rack. */
  activeShelf?: string
  /** The shelf or item under the pointer, or focused by keyboard. */
  hovered?: string
  openItem?: string
  slide: RefObject<number>
  onHover: (id?: string) => void
  onPick: (id: string) => void
}

export const isClick = (e: ThreeEvent<MouseEvent>) => e.delta < 10

export const Rack = memo(function Rack({ rack, index, activeShelf, hovered, openItem, slide, onHover, onPick }: RackProps) {
  const slot = RACK_SLOTS[index]
  return (
    <group position={slot.position} rotation-y={slot.rotation}>
      <Sign name={rack.name} index={index} />
      {!activeShelf && <WholeRack index={index} onHover={onHover} onPick={onPick} />}
      {rack.shelves.map((shelf, i) => (
        <Shelf
          key={shelf.id} id={shelf.id} name={shelf.name} kind={rack.kind} color={rack.color} rackIndex={index} index={i} seed={index * 3 + i + 1}
          active={activeShelf === shelf.id} hovered={hovered} openItem={openItem} slide={slide} onHover={onHover} onPick={onPick}
        />
      ))}
    </group>
  )
})

/** From across the room, every part of a bookcase leads to its nearest shelf. */
function WholeRack({ index, onHover, onPick }: { index: number } & Pick<RackProps, 'onHover' | 'onPick'>) {
  return (
    <mesh
      position={[0, RACK_BOX.height / 2, RACK_BOX.depth / 2]} visible={false}
      onPointerMove={(e) => { e.stopPropagation(); onHover(shelfAtHeight(index, e.point.y)?.id) }}
      onPointerOut={() => onHover(undefined)}
      onClick={(e) => {
        e.stopPropagation()
        const shelf = shelfAtHeight(index, e.point.y)
        if (shelf && isClick(e)) onPick(shelf.id)
      }}
    >
      <boxGeometry args={[W, RACK_BOX.height, RACK_BOX.depth]} />
    </mesh>
  )
}

function Sign({ name, index }: { name: string; index: number }) {
  const material = useMemo(() => bookMaterial(shelfLight(index, 0), '#ffffff', signTexture(name, 'carved')), [name, index])
  return (
    <mesh position={[0, RACK_TOP + 0.13, RACK.depth + 0.024]} material={material} raycast={() => null}>
      <planeGeometry args={[1.42, 0.2]} />
    </mesh>
  )
}

interface ShelfProps extends Omit<RackProps, 'rack' | 'index' | 'activeShelf'> {
  id: string
  name: string
  kind: Kind
  color: string
  rackIndex: number
  index: number
  seed: number
  active: boolean
}

function Shelf({ id, name, kind, color, rackIndex, index, seed, active, hovered, openItem, slide, onHover, onPick }: ShelfProps) {
  const { items, blanks } = useMemo(() => arrangeShelf(id, seed), [id, seed])
  const light = useMemo(() => shelfLight(rackIndex, index), [rackIndex, index])
  const plate = useMemo(() => bookMaterial(light, '#ffffff', signTexture(name, 'brass')), [light, name])
  const glow = useMemo(() => glowMaterial('#ffab52', 0.55), [])
  const floor = shelfFloor(index)
  const lit = hovered === id && !active

  const pick = (e: ThreeEvent<MouseEvent>, item?: Item) => {
    e.stopPropagation()
    if (!isClick(e)) return
    // From across the room a click walks up to the shelf. Up close it takes the thing itself.
    if (!active) onPick(id)
    else if (item) onPick(item.id)
  }

  return (
    <group position-y={floor} onClick={pick}>
      <mesh
        position={[0, shelfHeight / 2 - board / 2, 0.034]} visible={false}
        // Move, not over: walking up to a shelf changes what the thing already under the pointer means.
        onPointerMove={(e) => { e.stopPropagation(); onHover(active ? undefined : id) }}
        onPointerOut={() => onHover(undefined)}
      >
        <planeGeometry args={[W, shelfHeight]} />
      </mesh>
      <sprite position={[0, 0.32, D + 0.1]} material={glow} visible={lit} scale={[3, 1.6, 1]} raycast={() => null} />
      <Blanks places={blanks} kind={kind} color={color} light={light} />
      {items.map((place) => (
        <ShelfItem
          key={place.item.id} place={place} kind={kind} color={color} light={light} slide={slide}
          raised={active && hovered === place.item.id} open={openItem === place.item.id}
          onPoint={(e) => { e.stopPropagation(); onHover(active ? place.item.id : id) }}
          onOut={() => onHover(undefined)}
          onClick={(e) => pick(e, place.item)}
        />
      ))}
      <mesh position={[0, -board / 2, D + 0.001]} material={plate}><planeGeometry args={[0.36, 0.0506]} /></mesh>
    </group>
  )
}

type Hsl = [hue: number, saturation: number, lightness: number]

const accent = ({ h, s }: { h: number; s: number }, seed: number): Hsl => [h, s * 0.5, 0.15 + (seed - 0.62) * 0.25]
const BLANK_COLORS: Record<Kind, (own: { h: number; s: number }, seed: number) => Hsl> = {
  book: (own, seed) => (seed > 0.62 ? accent(own, seed) : [0.055 + seed * 0.04, 0.38, 0.13 + seed * 0.2]),
  article: (own, seed) => (seed > 0.7 ? [own.h, own.s * 0.6, 0.2 + seed * 0.15] : [0.1, 0.25, 0.42 + seed * 0.35]),
  video: (own, seed) => (seed > 0.8 ? [own.h, own.s * 0.5, 0.12] : [0.75, 0.06, 0.03 + seed * 0.04]),
  podcast: (_, seed) => [seed * 7 % 1, 0.28, 0.1 + (seed * 3 % 1) * 0.22],
  repo: (own, seed) => (seed > 0.62 ? accent(own, seed) : [0.6, 0.08, 0.1 + seed * 0.3]),
}

// Instanced because the room holds hundreds of these.
function Blanks({ places, kind, color, light }: { places: Place[]; kind: Kind; color: string; light: ShelfLight }) {
  const outside = useMemo(() => bookMaterial(light, '#ffffff'), [light])
  const inside = useMemo(() => bookMaterial(light, PAPER), [light])
  const covers = useRef<InstancedMesh>(null)
  const pages = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const at = new Object3D()
    const tint = new Color()
    const own = { h: 0, s: 0, l: 0 }
    new Color(color).getHSL(own)
    places.forEach((b, i) => {
      at.position.set(b.x, b.height / 2, BOOK_FRONT - 0.045 - b.depth / 2 - (b.seed * 7 % 1) * 0.025)
      at.rotation.z = b.lean
      at.scale.set(b.thickness, b.height, b.depth)
      at.updateMatrix()
      covers.current!.setMatrixAt(i, at.matrix)
      at.scale.set(b.thickness * 0.8, b.height * 0.97, b.depth * 0.8)
      at.translateZ(-b.depth * 0.05)
      at.updateMatrix()
      pages.current?.setMatrixAt(i, at.matrix)
      covers.current!.setColorAt(i, tint.setHSL(...BLANK_COLORS[kind](own, b.seed)))
    })
    covers.current!.instanceMatrix.needsUpdate = true
    if (pages.current) pages.current.instanceMatrix.needsUpdate = true
    covers.current!.instanceColor!.needsUpdate = true
  }, [places, kind, color])

  if (!places.length) return null
  const bound = kind === 'book' || kind === 'repo'
  const shape = kind === 'book' ? shapes.book : kind === 'repo' ? shapes.binder : shapes.box
  return (
    <group>
      <instancedMesh key={`c${places.length}`} ref={covers} args={[shape, outside, places.length]} raycast={() => null} />
      {bound && <instancedMesh key={`p${places.length}`} ref={pages} args={[shapes.box, inside, places.length]} raycast={() => null} />}
    </group>
  )
}
