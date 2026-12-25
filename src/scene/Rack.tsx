import type { ThreeEvent } from '@react-three/fiber'
import { memo, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, InstancedMesh, MeshStandardMaterial, Object3D } from 'three'
import type { Rack as RackData, Topic } from '../library'
import { Book, bookGeometry } from './Book'
import { arrangeShelf, RACK, RACK_SLOTS, RACK_TOP, shelfFloor, type BookPlace } from './layout'
import { brass, glowMaterial, paper, wood } from './materials'
import { signTexture } from './textures'

const { width: W, depth: D, base, shelfHeight, board, side } = RACK
const BOOK_FRONT = D - 0.035

export interface RackProps {
  rack: RackData
  index: number
  /** The shelf being looked at, if it is on this rack. */
  activeShelf?: string
  /** The shelf or topic under the pointer, or focused by keyboard. */
  hovered?: string
  openTopic?: string
  slide: RefObject<number>
  onHover: (id?: string) => void
  onPick: (id: string) => void
}

export const isClick = (e: ThreeEvent<MouseEvent>) => e.delta < 7

export const Rack = memo(function Rack({ rack, index, activeShelf, hovered, openTopic, slide, onHover, onPick }: RackProps) {
  const slot = RACK_SLOTS[index]
  return (
    <group position={slot.position} rotation-y={slot.rotation}>
      <Frame name={rack.name} />
      {rack.shelves.map((shelf, i) => (
        <Shelf
          key={shelf.id} id={shelf.id} name={shelf.name} color={rack.color} index={i} seed={index * 3 + i + 1}
          active={activeShelf === shelf.id} hovered={hovered} openTopic={openTopic} slide={slide} onHover={onHover} onPick={onPick}
        />
      ))}
    </group>
  )
})

function Frame({ name }: { name: string }) {
  const sign = useMemo(() => new MeshStandardMaterial({ map: signTexture(name, 'carved'), roughness: 0.6 }), [name])
  const top = RACK_TOP
  return (
    <group>
      <mesh position={[0, top / 2, 0.015]} material={wood.rackInside} receiveShadow><boxGeometry args={[W, top, 0.03]} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 - side / 2), top / 2, D / 2]} material={wood.rack} castShadow receiveShadow>
          <boxGeometry args={[side, top, D]} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, shelfFloor(i) - board / 2, D / 2]} material={wood.rack} castShadow receiveShadow>
          <boxGeometry args={[W - side * 2, board, D - 0.01]} />
        </mesh>
      ))}
      <mesh position={[0, top + 0.14, D / 2]} material={wood.dark} castShadow><boxGeometry args={[W, 0.28, D + 0.02]} /></mesh>
      <mesh position={[0, top + 0.31, D / 2 + 0.02]} material={wood.rack} castShadow><boxGeometry args={[W + 0.12, 0.07, D + 0.12]} /></mesh>
      <mesh position={[0, top + 0.14, D + 0.012]} material={sign}><planeGeometry args={[1.62, 0.228]} /></mesh>
      <mesh position={[0, (base - board) / 2, D / 2]} material={wood.dark} receiveShadow><boxGeometry args={[W - side * 2, base - board, D - 0.04]} /></mesh>
      <mesh position={[0, 0.05, D / 2 + 0.02]} material={wood.rack}><boxGeometry args={[W + 0.04, 0.1, D + 0.04]} /></mesh>
      {[-1.5, -0.5, 0.5, 1.5].map((n) => {
        const w = (W - side * 2) / 4
        return (
          <group key={n} position={[n * w, (base + 0.05) / 2, D - 0.01]}>
            <mesh material={wood.rack} receiveShadow><boxGeometry args={[w - 0.02, base - 0.2, 0.025]} /></mesh>
            <mesh position-z={0.014} material={wood.dark}><boxGeometry args={[w - 0.16, base - 0.34, 0.01]} /></mesh>
            <mesh position={[(n * 2 + 4) % 4 === 1 ? w / 2 - 0.05 : -w / 2 + 0.05, 0.04, 0.03]} material={brass}><sphereGeometry args={[0.017, 14, 12]} /></mesh>
          </group>
        )
      })}
    </group>
  )
}

interface ShelfProps extends Omit<RackProps, 'rack' | 'index' | 'activeShelf'> {
  id: string
  name: string
  color: string
  index: number
  seed: number
  active: boolean
}

function Shelf({ id, name, color, index, seed, active, hovered, openTopic, slide, onHover, onPick }: ShelfProps) {
  const { topics, blanks } = useMemo(() => arrangeShelf(id, seed), [id, seed])
  const plate = useMemo(() => new MeshStandardMaterial({ map: signTexture(name, 'brass'), roughness: 0.45, metalness: 0.25 }), [name])
  const glow = useMemo(() => glowMaterial('#ffab52', 0.55), [])
  const floor = shelfFloor(index)
  const lit = hovered === id && !active

  const pick = (e: ThreeEvent<MouseEvent>, topic?: Topic) => {
    e.stopPropagation()
    if (!isClick(e)) return
    // From across the room a click walks up to the shelf. Up close it takes the book.
    if (!active) onPick(id)
    else if (topic) onPick(topic.id)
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
      <mesh position={[0, 0.32, D + 0.03]} material={glow} visible={lit} raycast={() => null}><planeGeometry args={[3, 1.35]} /></mesh>
      <Blanks places={blanks} color={color} />
      {topics.map((place) => (
        <Book
          key={place.topic.id} place={place} color={color} front={BOOK_FRONT} slide={slide}
          raised={active && hovered === place.topic.id} open={openTopic === place.topic.id}
          onPoint={(e) => { e.stopPropagation(); onHover(active ? place.topic.id : id) }}
          onOut={() => onHover(undefined)}
          onClick={(e) => pick(e, place.topic)}
        />
      ))}
      <mesh position={[0, -board / 2, D + 0.001]} material={plate}><planeGeometry args={[0.36, 0.0506]} /></mesh>
    </group>
  )
}

// Instanced because the room holds a few hundred of these.
function Blanks({ places, color }: { places: BookPlace[]; color: string }) {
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
      pages.current!.setMatrixAt(i, at.matrix)
      if (b.seed > 0.62) tint.setHSL(own.h, own.s * 0.5, 0.15 + (b.seed - 0.62) * 0.25)
      else tint.setHSL(0.055 + b.seed * 0.04, 0.38, 0.13 + b.seed * 0.2)
      covers.current!.setColorAt(i, tint)
    })
    for (const mesh of [covers.current!, pages.current!]) mesh.instanceMatrix.needsUpdate = true
    covers.current!.instanceColor!.needsUpdate = true
  }, [places, color])

  if (!places.length) return null
  return (
    <group>
      <instancedMesh key={`c${places.length}`} ref={covers} args={[bookGeometry.shell, undefined, places.length]} raycast={() => null} castShadow receiveShadow>
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
      <instancedMesh key={`p${places.length}`} ref={pages} args={[bookGeometry.box, paper, places.length]} raycast={() => null} />
    </group>
  )
}
