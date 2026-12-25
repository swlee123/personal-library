import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import { MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three'
import type { View } from '../useView'
import { ROOM, SHELF_FOV, shelfCamera, shelfSlide } from './layout'
import { useStillness } from './motion'

const { clamp, damp } = MathUtils
const UP = new Vector3(0, 1, 0)
const YAW_LIMIT = 1.25

export function CameraRig({ view, slide }: { view: View; slide: RefObject<number> }) {
  const { gl, size } = useThree()
  const still = useStillness()
  const look = useRef({ yaw: 0, pitch: 0, step: 0, slide: 0 })
  const atShelf = useRef(false)
  const started = useRef(false)

  useEffect(() => {
    atShelf.current = !!view.shelf
    look.current.slide = 0
  }, [view.shelf])

  useEffect(() => {
    const el = gl.domElement
    let last: { x: number; y: number; id: number } | undefined
    const down = (e: PointerEvent) => {
      last ??= { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
    const move = (e: PointerEvent) => {
      if (last?.id !== e.pointerId) return
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      last = { x: e.clientX, y: e.clientY, id: e.pointerId }
      const l = look.current
      if (atShelf.current) {
        l.slide -= dx * 0.0035
      } else {
        l.yaw = clamp(l.yaw + dx * 0.0032, -YAW_LIMIT, YAW_LIMIT)
        l.pitch = clamp(l.pitch + dy * 0.0022, -0.35, 0.35)
      }
    }
    const up = (e: PointerEvent) => {
      if (last?.id === e.pointerId) last = undefined
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const l = look.current
      if (atShelf.current) l.slide += (e.deltaX + e.deltaY) * 0.001
      else l.step = clamp(l.step - e.deltaY * 0.003, 0, 3.4)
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
    let target: Vector3
    let fov = SHELF_FOV
    if (view.shelf) {
      ({ position, target } = shelfCamera(view.shelf, aspect, slide.current))
    } else {
      position = new Vector3(0, 2.0, ROOM.front - 1.1 - l.step)
      target = position.clone().add(
        new Vector3(-Math.sin(l.yaw) * Math.cos(l.pitch), Math.sin(l.pitch) - 0.035, -Math.cos(l.yaw) * Math.cos(l.pitch)),
      )
      fov = aspect < 1 ? 58 : 47
    }
    const turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, target, UP))
    const k = 1 - Math.exp(-speed * dt)
    cam.position.lerp(position, k)
    cam.quaternion.slerp(turn, k)
    cam.fov = damp(cam.fov, fov, speed, dt)
    cam.updateProjectionMatrix()
  })
  return null
}
