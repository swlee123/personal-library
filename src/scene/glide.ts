import { MathUtils, Vector3 } from 'three'

const { clamp, lerp, degToRad } = MathUtils

/** Where the camera is, told by what it looks at. Angles and `span` blend into a curved path, where a position would cut straight across. */
export interface Pose {
  target: Vector3
  /** Radians around the target, and above it. */
  turn: number
  lift: number
  /** Half the height of what is in view at the target, in metres. */
  span: number
  fov: number
  exposure: number
}

const tan = (fov: number) => Math.tan(degToRad(fov) / 2)

export function poseFrom(position: Vector3, target: Vector3, fov: number, exposure: number): Pose {
  const away = position.clone().sub(target)
  const distance = away.length()
  return { target: target.clone(), turn: Math.atan2(away.x, away.z), lift: Math.asin(away.y / distance), span: distance * tan(fov), fov, exposure }
}

export function positionOf({ target, turn, lift, span, fov }: Pose) {
  return new Vector3(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)).multiplyScalar(span / tan(fov)).add(target)
}

/** Slow at both ends. */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** The pose at `t` of the way, from 0 to 1. */
export function glide(from: Pose, to: Pose, t: number): Pose {
  const e = ease(clamp(t, 0, 1))
  // Equal steps in ratio look like steady walking. Equal steps in metres would rush at the end.
  const ratio = Math.log(to.span / from.span)
  const span = from.span * Math.exp(ratio * e)
  const zooms = Math.abs(ratio) > 0.4
  // While zooming, a shelf moves in a straight line from where it was clicked to the middle of the view.
  const target = from.target.clone().lerp(to.target, zooms ? (span - from.span) / (to.span - from.span) : e)
  // From one shelf to another, step back on the way to clear the furniture.
  const back = zooms ? 0 : Math.min(0.9, from.target.distanceTo(to.target) * 0.18) * Math.sin(Math.PI * e)
  return {
    target,
    turn: lerp(from.turn, to.turn, e),
    lift: lerp(from.lift, to.lift, e) + back * 0.25,
    span: span * Math.exp(back),
    fov: lerp(from.fov, to.fov, e),
    exposure: lerp(from.exposure, to.exposure, e),
  }
}
