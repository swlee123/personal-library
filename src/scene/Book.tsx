import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { BoxGeometry, Color, ExtrudeGeometry, MathUtils, PlaneGeometry, Shape, type Group } from 'three'
import { BOOK_FRONT, RACK, shelfDistance, type TopicPlace } from './layout'
import { bookMaterial, type ShelfLight } from './lit'
import { useStillness } from './motion'
import { coverTexture, spineTexture } from './textures'

const { damp } = MathUtils

export const PAPER = '#efe3c8'

/** Book parts of size 1, stretched to each book. The spine faces +z and the front cover +x. */
export const bookGeometry = (() => {
  // Seen from above: two boards and a rounded spine, open at the back for the pages.
  const shell = new Shape()
  shell.moveTo(-0.5, -0.5)
  shell.lineTo(-0.42, -0.5)
  shell.lineTo(-0.42, 0.36)
  shell.lineTo(0.42, 0.36)
  shell.lineTo(0.42, -0.5)
  shell.lineTo(0.5, -0.5)
  shell.lineTo(0.5, 0.4)
  shell.quadraticCurveTo(0, 0.6, -0.5, 0.4)
  shell.closePath()
  const cover = new ExtrudeGeometry(shell, { depth: 1, bevelEnabled: false, curveSegments: 8 })
  cover.rotateX(Math.PI / 2)
  cover.translate(0, 0.5, 0)

  const label = new PlaneGeometry(1, 1, 10, 1)
  const at = label.attributes.position
  for (let i = 0; i < at.count; i++) {
    const t = at.getX(i) + 0.5
    at.setZ(i, 0.403 + 0.4 * t * (1 - t))
  }
  label.computeVertexNormals()
  return { shell: cover, box: new BoxGeometry(1, 1, 1), label, plane: new PlaneGeometry(1, 1) }
})()

interface Props {
  place: TopicPlace
  color: string
  light: ShelfLight
  slide: RefObject<number>
  raised: boolean
  open: boolean
  onPoint: (e: ThreeEvent<PointerEvent>) => void
  onOut: () => void
  onClick: (e: ThreeEvent<MouseEvent>) => void
}

export function Book({ place, color, light, slide, raised, open, onPoint, onOut, onClick }: Props) {
  const { topic, thickness, height, depth, x, seed } = place
  const ref = useRef<Group>(null)
  const still = useStillness()

  const tint = useMemo(() => {
    const c = new Color(color)
    return `#${c.offsetHSL((seed - 0.5) * 0.05, 0.04, (seed * 5 % 1 - 0.4) * 0.13).getHexString()}`
  }, [color, seed])
  const cloth = useMemo(() => bookMaterial(light, tint), [light, tint])
  const paper = useMemo(() => bookMaterial(light, PAPER), [light])
  const spine = useMemo(
    () => bookMaterial(light, '#ffffff', spineTexture(topic.title, tint, thickness, height)),
    [light, topic.title, tint, thickness, height],
  )
  // Kept once made, so the cover is still there while the book flies back.
  const wasOpen = useRef(false)
  wasOpen.current ||= open
  const cover = useMemo(
    () => (wasOpen.current ? bookMaterial(light, '#ffffff', coverTexture(topic, tint)) : null),
    [light, topic, tint, wasOpen.current],
  )
  useEffect(() => () => { spine.uniforms.picture.value.dispose(); spine.dispose(); cloth.dispose(); paper.dispose() }, [spine, cloth, paper])
  useEffect(() => () => { cover?.uniforms.picture.value.dispose(); cover?.dispose() }, [cover])

  const restZ = BOOK_FRONT - depth / 2
  useFrame(({ size }, dt) => {
    const g = ref.current!
    const speed = still ? 1000 : 5
    const distance = shelfDistance(size.width / size.height)
    const to = open
      ? { x: slide.current, y: RACK.shelfHeight * 0.36 + 0.12, z: RACK.depth + distance - 1.1, turn: -Math.PI / 2 }
      : { x, y: height / 2 + (raised ? 0.012 : 0), z: restZ + (raised ? 0.085 : 0), turn: 0 }
    g.position.z = damp(g.position.z, to.z, speed, dt)
    // The book clears its neighbours before it moves sideways or turns.
    const clear = still ? 1 : MathUtils.smoothstep(g.position.z, restZ + 0.12, restZ + 0.4)
    const turnSpeed = open ? speed * clear : speed * 2
    g.position.x = damp(g.position.x, to.x, turnSpeed, dt)
    g.position.y = damp(g.position.y, to.y, open ? turnSpeed : speed * 2, dt)
    g.rotation.y = damp(g.rotation.y, to.turn, turnSpeed, dt)
    g.rotation.x = damp(g.rotation.x, raised && !open ? 0.05 : 0, speed * 1.5, dt)
  })

  return (
    <group ref={ref} position={[x, height / 2, restZ]} onPointerMove={onPoint} onPointerOut={onOut} onClick={onClick}>
      <group scale={[thickness, height, depth]}>
        <mesh geometry={bookGeometry.shell} material={cloth} />
        <mesh geometry={bookGeometry.box} material={paper} scale={[0.84, 0.975, 0.84]} position-z={-0.06} />
        <mesh geometry={bookGeometry.label} material={spine} />
        {cover && <mesh geometry={bookGeometry.plane} material={cover} position={[0.503, 0, -0.05]} rotation-y={Math.PI / 2} scale={[0.9, 1, 1]} />}
      </group>
    </group>
  )
}
