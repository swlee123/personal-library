import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import { MathUtils, PerspectiveCamera, Raycaster, Vector2 } from 'three'
import { library } from '../library'
import { idBeside, type View } from '../useView'
import { glide, poseFrom, positionOf, type Pose } from './glide'
import { lookAlong, rackCamera, ROOM_CENTRE, ROOM_FOV, roomCamera, SHELF_FOV, shelfCamera, shelfSlide } from './layout'
import { shelfLight } from './lit'
import { useStillness, walkSeconds } from './motion'

const { clamp, damp, degToRad, lerp } = MathUtils
const FRONT_TURN = degToRad(45)
const FRONT_LIFT = degToRad(35)
const ROOM_EXPOSURE = 1.4
/** Zooming in this far on a rack walks up to it. */
const WALK_UP_ZOOM = 2.2
/** Zooming this much in front of a rack or shelf steps closer or further away. */
const STEP_ZOOM = 0.2
/** Sideways movement that counts as a swipe, in pixels. */
const SWIPE = 60
/** A trackpad keeps sending movement after the fingers lift. This long without any means the swipe is over. */
const SWIPE_REST_MS = 140
/** A slow frame must not skip part of the walk. */
const LONGEST_STEP = 0.1

/** Trails a little behind dragging and zooming, so they feel smooth. */
function follow(pose: Pose, goal: Pose, dt: number): Pose {
  const k = 1 - Math.exp(-3.4 * dt)
  const near = (key: 'turn' | 'lift' | 'span' | 'fov' | 'exposure') => lerp(pose[key], goal[key], k)
  return { target: pose.target.clone().lerp(goal.target, k), turn: near('turn'), lift: near('lift'), span: near('span'), fov: near('fov'), exposure: near('exposure') }
}

interface Props { view: View; slide: RefObject<number>; onPick: (id?: string) => void }

export function CameraRig({ view, slide, onPick }: Props) {
  const { gl, size, camera: viewer } = useThree()
  const still = useStillness()
  const look = useRef({ turn: FRONT_TURN, lift: FRONT_LIFT, zoom: 1, slide: 0, centre: ROOM_CENTRE.clone() })
  const pose = useRef<Pose>(null)
  const walk = useRef<{ from: Pose; seconds: number; length: number }>(null)
  const seen = useRef(view)
  const latest = useRef(view)
  latest.current = view

  useEffect(() => {
    look.current.slide = 0
    look.current.zoom = 1
    look.current.centre.copy(ROOM_CENTRE)
  }, [view.rack, view.shelf])

  useEffect(() => {
    const el = gl.domElement
    const fingers = new Map<number, { x: number; y: number }>()
    const spread = () => {
      const [a, b] = fingers.values()
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const eye = new Raycaster()
    let stepping = 0
    let swiped = 0
    let swipeDone = false
    let lastWheel = 0
    const swipe = (dx: number) => {
      if (swipeDone) return
      swiped = Math.sign(dx) === Math.sign(swiped) ? swiped + dx : dx
      if (Math.abs(swiped) < SWIPE) return
      swipeDone = true
      onPick(idBeside(latest.current, swiped > 0 ? 1 : -1))
    }
    const newSwipe = () => {
      swiped = 0
      swipeDone = false
    }
    /** Up close on a narrow screen, first along the shelf and then on to the next rack. */
    const sideways = (dx: number) => {
      const l = look.current
      const limit = latest.current.shelf ? shelfSlide(el.clientWidth / el.clientHeight) : 0
      const wanted = l.slide + dx * 0.0035
      l.slide = clamp(wanted, -limit, limit)
      if (wanted !== l.slide) swipe(dx)
    }
    const zoomBy = (factor: number, x: number, y: number) => {
      // Leftover scrolling during a walk must not start the next one.
      if (walk.current) return
      const { rack, shelf: near } = latest.current
      const point = () => {
        const box = el.getBoundingClientRect()
        eye.setFromCamera(new Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), viewer)
        return lookAlong(eye.ray)
      }
      if (rack) {
        const by = Math.log(factor)
        stepping = Math.sign(by) === Math.sign(stepping) ? stepping + by : by
        if (Math.abs(stepping) < STEP_ZOOM) return
        const closer = stepping > 0
        stepping = 0
        if (!closer) onPick(near && rack.id)
        else if (!near) onPick(point().shelf?.id ?? rack.id)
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
      const { point: at, shelf } = point()
      if (shelf && l.zoom > WALK_UP_ZOOM) onPick(shelf.rack.id)
      // Keeps what the pointer is on in place while the room grows around it.
      else if (l.zoom > 1) l.centre.sub(at).multiplyScalar(before / l.zoom).add(at)
    }
    const down = (e: PointerEvent) => {
      if (!fingers.size) newSwipe()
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
      } else if (latest.current.rack) {
        sideways(-dx)
      } else {
        // Stops short of the walls' outsides, which are not modelled.
        l.turn = clamp(l.turn - dx * 0.004, degToRad(8), degToRad(82))
        l.lift = clamp(l.lift + dy * 0.003, degToRad(14), degToRad(68))
      }
    }
    const up = (e: PointerEvent) => fingers.delete(e.pointerId)
    const wheel = (e: WheelEvent) => {
      if ((e.target as Element).closest('aside, dialog, .titles')) return
      e.preventDefault()
      if (latest.current.rack && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        if (e.timeStamp - lastWheel > SWIPE_REST_MS) newSwipe()
        lastWheel = e.timeStamp
        sideways(e.deltaX)
        return
      }
      zoomBy(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY)
    }
    el.addEventListener('pointerdown', down)
    // On the window, so that it also works with the pointer over a button.
    addEventListener('wheel', wheel, { passive: false })
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      removeEventListener('wheel', wheel)
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
    }
  }, [gl, viewer, onPick])

  useFrame(({ camera }, dt) => {
    const cam = camera as PerspectiveCamera
    const aspect = size.width / size.height
    const l = look.current
    const limit = shelfSlide(aspect)
    l.slide = clamp(l.slide, -limit, limit)
    slide.current = damp(slide.current, l.slide, still ? 1000 : 8, dt)

    let goal: Pose
    if (view.rack) {
      const rackIndex = library.racks.indexOf(view.rack)
      const { position, target } = view.shelf ? shelfCamera(view.shelf, aspect, slide.current) : rackCamera(rackIndex, aspect)
      // Like eyes getting used to a darker corner.
      goal = poseFrom(position, target, SHELF_FOV, clamp(1.15 / shelfLight(rackIndex, view.shelf?.shelfIndex ?? 1).brightness, 1.2, 3))
    } else {
      goal = poseFrom(roomCamera(aspect, l.turn, l.lift, l.zoom).add(l.centre).sub(ROOM_CENTRE), l.centre, ROOM_FOV, ROOM_EXPOSURE)
    }

    if (seen.current.rack !== view.rack || seen.current.shelf !== view.shelf) {
      walk.current = pose.current && { from: pose.current, seconds: 0, length: walkSeconds(seen.current, view) }
    }
    seen.current = view
    if (still || !pose.current) {
      pose.current = goal
      walk.current = null
    } else if (walk.current) {
      walk.current.seconds += Math.min(dt, LONGEST_STEP)
      const t = walk.current.seconds / walk.current.length
      pose.current = glide(walk.current.from, goal, t)
      if (t >= 1) walk.current = null
    } else {
      pose.current = follow(pose.current, goal, dt)
    }

    const now = pose.current
    cam.position.copy(positionOf(now))
    cam.lookAt(now.target)
    cam.fov = now.fov
    cam.near = clamp(cam.position.distanceTo(now.target) * 0.1, 0.05, 2)
    cam.updateProjectionMatrix()
    gl.toneMappingExposure = now.exposure
  })
  return null
}
