import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, MathUtils, type Group, type ShaderMaterial } from 'three'
import type { Kind } from '../library'
import { LEAN_BACK, RACK, shelfDistance, type ItemPlace } from './layout'
import { bookMaterial, type ShelfLight } from './lit'
import { useStillness } from './motion'
import { shapes } from './shapes'
import { coverTexture, spineTexture } from './textures'

const { damp } = MathUtils

export const PAPER = '#efe3c8'
const PLASTIC = '#17151a'

function letGo(material?: ShaderMaterial | null) {
  material?.uniforms.picture.value?.dispose()
  material?.dispose()
}

interface Props {
  place: ItemPlace
  kind: Kind
  color: string
  light: ShelfLight
  slide: RefObject<number>
  raised: boolean
  open: boolean
  onPoint: (e: ThreeEvent<PointerEvent>) => void
  onOut: () => void
  onClick: (e: ThreeEvent<MouseEvent>) => void
}

export function ShelfItem({ place, kind, color, light, slide, raised, open, onPoint, onOut, onClick }: Props) {
  const { item, thickness, height, depth, x, z, faceOut, seed } = place
  const ref = useRef<Group>(null)
  const still = useStillness()

  const tint = useMemo(() => {
    const c = new Color(color)
    return `#${c.offsetHSL((seed - 0.5) * 0.05, 0.04, (seed * 5 % 1 - 0.4) * 0.13).getHexString()}`
  }, [color, seed])
  const body = useMemo(() => bookMaterial(light, { book: tint, repo: tint, video: PLASTIC, article: PAPER, podcast: PAPER }[kind]), [light, tint, kind])
  const inside = useMemo(() => bookMaterial(light, kind === 'podcast' ? PLASTIC : PAPER), [light, kind])
  const spine = useMemo(() => {
    const picture = spineTexture(kind, item, tint, thickness, height)
    return picture && bookMaterial(light, '#ffffff', picture)
  }, [light, kind, item, tint, thickness, height])
  // Kept once made, so the cover is still there while the thing flies back.
  const showCover = useRef(faceOut)
  showCover.current ||= open
  const cover = useMemo(
    () => (showCover.current ? bookMaterial(light, '#ffffff', coverTexture(kind, item, tint, depth, height, seed)) : null),
    [light, kind, item, tint, depth, height, seed, showCover.current],
  )
  useEffect(() => () => { letGo(body); letGo(inside) }, [body, inside])
  useEffect(() => () => letGo(spine), [spine])
  useEffect(() => () => letGo(cover), [cover])

  const restTurn = faceOut ? -Math.PI / 2 : 0
  const restTilt = faceOut ? -LEAN_BACK : 0
  useFrame(({ size }, dt) => {
    const g = ref.current!
    const speed = still ? 1000 : 5
    const distance = shelfDistance(size.width / size.height)
    const to = open
      ? { x: slide.current, y: RACK.shelfHeight * 0.36 + 0.12, z: RACK.depth + distance - 1.1, turn: -Math.PI / 2, tilt: 0 }
      : { x, y: height / 2 + (raised ? 0.012 : 0), z: z + (raised ? 0.085 : 0), turn: restTurn, tilt: raised ? restTilt + 0.05 : restTilt }
    g.position.z = damp(g.position.z, to.z, speed, dt)
    // It clears its neighbours before it moves sideways or turns.
    const clear = still ? 1 : MathUtils.smoothstep(g.position.z, z + 0.12, z + 0.4)
    const turnSpeed = open ? speed * clear : speed * 2
    g.position.x = damp(g.position.x, to.x, turnSpeed, dt)
    g.position.y = damp(g.position.y, to.y, open ? turnSpeed : speed * 2, dt)
    g.rotation.y = damp(g.rotation.y, to.turn, turnSpeed, dt)
    g.rotation.x = damp(g.rotation.x, to.tilt, speed * 1.5, dt)
  })

  const bound = kind === 'book' || kind === 'repo'
  return (
    <group ref={ref} position={[x, height / 2, z]} rotation={[restTilt, restTurn, 0]} onPointerMove={onPoint} onPointerOut={onOut} onClick={onClick}>
      <group scale={[thickness, height, depth]}>
        <mesh geometry={kind === 'book' ? shapes.book : kind === 'repo' ? shapes.binder : shapes.box} material={body} />
        {bound && <mesh geometry={shapes.box} material={inside} scale={[0.84, 0.975, 0.84]} position-z={-0.06} />}
        {kind === 'podcast' && <mesh geometry={shapes.disc} material={inside} scale={[0.4, 1, 1]} position={[-0.2, 0, -0.24]} />}
        {spine && (kind === 'book'
          ? <mesh geometry={shapes.curvedLabel} material={spine} />
          : <mesh geometry={shapes.plane} material={spine} position-z={kind === 'repo' ? 0.403 : 0.503} />)}
        {cover && (
          <mesh
            geometry={shapes.plane} material={cover} rotation-y={Math.PI / 2}
            position={[0.5 + 0.0015 / thickness, 0, bound ? -0.05 : 0]} scale={[bound ? 0.9 : 1, 1, 1]}
          />
        )}
      </group>
    </group>
  )
}
