import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import { MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three'
import type { View } from '../useView'
import { ROOM_CENTRE, ROOM_FOV, roomCamera, SHELF_FOV, shelfCamera, shelfSlide } from './layout'
import { shelfLight } from './lit'
import { useStillness } from './motion'

const { clamp, damp, degToRad } = MathUtils
const UP = new Vector3(0, 1, 0)
const FRONT_TURN = degToRad(45)
const FRONT_LIFT = degToRad(35)
const ROOM_EXPOSURE = 1.4

export function CameraRig({ view, slide }: { view: View; slide: RefObject<number> }) {
  const { gl, size } = useThree()
  const still = useStillness()
  const look = useRef({ turn: FRONT_TURN, lift: FRONT_LIFT, zoom: 1, slide: 0 })
  const atShelf = useRef(false)
  const started = useRef(false)

  useEffect(() => {
    atShelf.current = !!view.shelf
    look.current.slide = 0
  }, [view.shelf])

  useEffect(() => {
    const el = gl.domElement
    const fingers = new Map<number, { x: number; y: number }>()
    const spread = () => {
      const [a, b] = fingers.values()
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const zoomBy = (factor: number) => {
      look.current.zoom = clamp(look.current.zoom * factor, 0.8, 2.6)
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
      if (atShelf.current) {
        l.slide -= dx * 0.0035
      } else if (before) {
        zoomBy(spread() / before)
      } else {
        // Stops short of the walls' outsides, which are not modelled.
        l.turn = clamp(l.turn - dx * 0.004, degToRad(8), degToRad(82))
        l.lift = clamp(l.lift + dy * 0.003, degToRad(14), degToRad(68))
      }
    }
    const up = (e: PointerEvent) => fingers.delete(e.pointerId)
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (atShelf.current) look.current.slide += (e.deltaX + e.deltaY) * 0.001
      else zoomBy(Math.exp(-e.deltaY * 0.001))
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
  }, [gl])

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
      position = roomCamera(aspect, l.turn, l.lift, l.zoom)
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
