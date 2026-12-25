import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import { MathUtils, Matrix4, PerspectiveCamera, Quaternion, Raycaster, Vector2, Vector3 } from 'three'
import type { View } from '../useView'
import { lookAlong, ROOM_CENTRE, ROOM_FOV, roomCamera, SHELF_FOV, shelfCamera, shelfSlide } from './layout'
import { shelfLight } from './lit'
import { useStillness } from './motion'

const { clamp, damp, degToRad } = MathUtils
const UP = new Vector3(0, 1, 0)
const FRONT_TURN = degToRad(45)
const FRONT_LIFT = degToRad(35)
const ROOM_EXPOSURE = 1.4
/** Zooming in this far on a shelf walks up to it. */
const WALK_UP_ZOOM = 2.2
/** Leftover scrolling after a walk must not start the next one. */
const SETTLE_MS = 900

interface Props { view: View; slide: RefObject<number>; onPick: (id?: string) => void }

export function CameraRig({ view, slide, onPick }: Props) {
  const { gl, size, camera: viewer } = useThree()
  const still = useStillness()
  const look = useRef({ turn: FRONT_TURN, lift: FRONT_LIFT, zoom: 1, slide: 0, centre: ROOM_CENTRE.clone() })
  const atShelf = useRef(false)
  const started = useRef(false)
  const settled = useRef(0)

  useEffect(() => {
    atShelf.current = !!view.shelf
    look.current.slide = 0
    look.current.zoom = 1
    look.current.centre.copy(ROOM_CENTRE)
    settled.current = performance.now() + SETTLE_MS
  }, [view.shelf])

  useEffect(() => {
    const el = gl.domElement
    const fingers = new Map<number, { x: number; y: number }>()
    const spread = () => {
      const [a, b] = fingers.values()
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const eye = new Raycaster()
    let leaving = 0
    const zoomBy = (factor: number, x: number, y: number) => {
      if (performance.now() < settled.current) return
      if (atShelf.current) {
        leaving = factor < 1 ? leaving - Math.log(factor) : 0
        if (leaving > 0.2) {
          leaving = 0
          onPick()
        }
        return
      }
      const l = look.current
      const before = l.zoom
      l.zoom = clamp(before * factor, 0.8, 3)
      if (l.zoom <= before) {
        // Drifts back to the middle, so zooming all the way out shows the whole room again.
        l.centre.lerp(ROOM_CENTRE, before > 1 ? clamp((before - l.zoom) / (before - 1), 0, 1) : 1)
        return
      }
      const box = el.getBoundingClientRect()
      eye.setFromCamera(new Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), viewer)
      const { point, shelf } = lookAlong(eye.ray)
      if (shelf && l.zoom > WALK_UP_ZOOM) onPick(shelf.id)
      // Keeps what the pointer is on in place while the room grows around it.
      else if (l.zoom > 1) l.centre.sub(point).multiplyScalar(before / l.zoom).add(point)
    }
    const down = (e: PointerEvent) => {
      if (fingers.size < 2) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    const move = (e: PointerEvent) => {
      const last = fingers.get(e.pointerId)
      if (!last) return
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      const before = fingers.size === 2 ? spread() : 0
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const l = look.current
      if (before) {
        const [a, b] = fingers.values()
        zoomBy(spread() / before, (a.x + b.x) / 2, (a.y + b.y) / 2)
      } else if (atShelf.current) {
        l.slide -= dx * 0.0035
      } else {
        // Stops short of the walls' outsides, which are not modelled.
        l.turn = clamp(l.turn - dx * 0.004, degToRad(8), degToRad(82))
        l.lift = clamp(l.lift + dy * 0.003, degToRad(14), degToRad(68))
      }
    }
    const up = (e: PointerEvent) => fingers.delete(e.pointerId)
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (atShelf.current) look.current.slide += e.deltaX * 0.001
      zoomBy(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY)
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('wheel', wheel, { passive: false })
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('wheel', wheel)
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
    }
  }, [gl, viewer, onPick])

  useFrame(({ camera }, dt) => {
    const cam = camera as PerspectiveCamera
    const aspect = size.width / size.height
    const l = look.current
    // The first frame starts in place instead of flying in from nowhere.
    const speed = still || !started.current ? 1000 : 3.4
    started.current = true

    const limit = shelfSlide(aspect)
    l.slide = clamp(l.slide, -limit, limit)
    slide.current = damp(slide.current, l.slide, still ? 1000 : 8, dt)

    let position: Vector3
    let target = ROOM_CENTRE
    let fov = ROOM_FOV
    let exposure = ROOM_EXPOSURE
    if (view.shelf) {
      ({ position, target } = shelfCamera(view.shelf, aspect, slide.current))
      fov = SHELF_FOV
      // Like eyes getting used to a darker corner.
      exposure = clamp(1.15 / shelfLight(view.shelf.rackIndex, view.shelf.shelfIndex).brightness, 1.2, 3)
    } else {
      position = roomCamera(aspect, l.turn, l.lift, l.zoom).add(l.centre).sub(ROOM_CENTRE)
      target = l.centre
    }
    const turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, target, UP))
    const k = 1 - Math.exp(-speed * dt)
    cam.position.lerp(position, k)
    cam.quaternion.slerp(turn, k)
    cam.fov = damp(cam.fov, fov, speed, dt)
    cam.near = clamp(cam.position.distanceTo(target) * 0.1, 0.05, 2)
    cam.updateProjectionMatrix()
    gl.toneMappingExposure = damp(gl.toneMappingExposure, exposure, speed, dt)
  })
  return null
}
