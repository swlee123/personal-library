import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial, type Group } from 'three'
import { FIRE, random } from './layout'
import { fireStrength, glowMaterial } from './lit'
import { useStillness } from './motion'

/** Everything that burns or moves. The stonework around it is part of the model. */
export function Fire() {
  return (
    <group>
      <Flames />
      <Candles />
      <Lamp />
      <Clock />
    </group>
  )
}

function Flames() {
  const still = useStillness()
  const upright = useRef<Group>(null)
  const flames = useMemo(
    () => [0.2, 0.55, 0.9].map((seed) => new ShaderMaterial({
      ...flameShader, uniforms: { time: { value: 2 }, seed: { value: seed } },
      transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    })), [])
  const halo = useMemo(() => glowMaterial('#ff7a22', 0.34), [])
  const coals = useMemo(() => glowMaterial('#ff5a10', 0.8), [])

  useFrame(({ camera }, dt) => {
    // The flames are flat pictures that turn to face the viewer.
    upright.current!.rotation.y = Math.atan2(camera.position.x - FIRE.x, camera.position.z - FIRE.z)
    if (still) return
    for (const f of flames) f.uniforms.time.value += dt
    const t = flames[0].uniforms.time.value
    const flicker = Math.sin(t * 9.1) * 0.05 + Math.sin(t * 15.7 + 1) * 0.04 + Math.sin(t * 3.3) * 0.07
    fireStrength.value = 1 + flicker
    halo.opacity = 0.34 + flicker * 0.6
  })

  return (
    <group position={[FIRE.x, FIRE.floor, FIRE.z]}>
      <sprite material={coals} position-y={0.12} scale={[1.1, 0.5, 1]} raycast={() => null} />
      <group ref={upright}>
        {flames.map((material, i) => (
          <mesh key={i} position={[(i - 1) * 0.07, 0.56, (i - 1) * 0.08]} rotation-y={(i - 1) * 0.3} material={material} raycast={() => null}>
            <planeGeometry args={[1.05, 1.02 - i * 0.08]} />
          </mesh>
        ))}
      </group>
      <sprite material={halo} position={[0, 0.5, 0.2]} scale={[2.8, 2.4, 1]} raycast={() => null} />
      <Sparks />
    </group>
  )
}

function Candles() {
  const halo = useMemo(() => glowMaterial('#ffb14d', 0.7), [])
  return (
    <group position={[FIRE.x, 1.735, FIRE.z + 0.12]}>
      {[[-1.05, 0.24], [-0.9, 0.16], [1, 0.2]].map(([x, h]) => (
        <group key={x} position={[x, h + 0.03, 0]}>
          <mesh scale={[0.6, 1.8, 0.6]} raycast={() => null}><sphereGeometry args={[0.016, 10, 10]} /><meshBasicMaterial color="#fff0b8" toneMapped={false} /></mesh>
          <sprite material={halo} scale={0.36} raycast={() => null} />
        </group>
      ))}
    </group>
  )
}

function Lamp() {
  const halo = useMemo(() => glowMaterial('#ffb765', 0.5), [])
  return <sprite material={halo} position={[2.57, 1.1, 1.58]} scale={1} raycast={() => null} />
}

/** Tells the visitor's own time. */
function Clock() {
  const now = useMemo(() => new Date(), [])
  const minutes = now.getMinutes()
  const hours = (now.getHours() % 12) + minutes / 60
  const hand = (turn: number, length: number, width: number) => (
    <group rotation-z={-turn * Math.PI * 2}>
      <mesh position={[0, length / 2, 0.006]}><planeGeometry args={[width, length]} /><meshBasicMaterial color="#20140c" /></mesh>
    </group>
  )
  return (
    <group position={[FIRE.x, 2.55, FIRE.z + 0.14]}>
      <mesh><circleGeometry args={[0.32, 48]} /><meshBasicMaterial color="#c9bda3" /></mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <group key={i} rotation-z={(i / 12) * Math.PI * 2}>
          <mesh position={[0, 0.265, 0.003]}><planeGeometry args={[i % 3 ? 0.012 : 0.024, 0.05]} /><meshBasicMaterial color="#20140c" /></mesh>
        </group>
      ))}
      {hand(hours / 12, 0.16, 0.022)}
      {hand(minutes / 60, 0.24, 0.014)}
    </group>
  )
}

const flameShader = {
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `
    varying vec2 vUv; uniform float time; uniform float seed;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 3.) * .3 + noise(p * 4.3 + 9.) * .15; }
    void main(){
      vec2 p = vec2(vUv.x * 2. - 1., vUv.y);
      float t = time * 1.25 + seed * 10.;
      p.x += (fbm(vec2(p.x * 1.6 + seed, p.y * 1.8 - t)) - .5) * .75 * p.y;
      float body = 0.;
      for (float i = 0.; i < 3.; i++) {
        float cx = (i - 1.) * .4 + (seed - .5) * .2;
        float tall = .60 + .30 * noise(vec2(i * 5. + seed * 7., t * .8)) - abs(i - 1.) * .16;
        float wide = .40 * pow(max(0., 1. - p.y / tall), .75) * (.55 + .45 * smoothstep(0., .18, p.y));
        body = max(body, 1. - smoothstep(wide * .35, wide + .001, abs(p.x - cx)));
      }
      float n = fbm(vec2(p.x * 3.4 + seed * 4., p.y * 2.6 - t * 1.7));
      float heat = body * smoothstep(.0, .55, n + .42 - p.y * .55) * smoothstep(0., .07, p.y);
      vec3 col = mix(vec3(.85, .10, .01), vec3(1., .42, .04), smoothstep(.15, .55, heat));
      col = mix(col, vec3(1., .86, .42), smoothstep(.55, 1., heat));
      gl_FragColor = vec4(col * heat * 1.15, 1.);
      #include <colorspace_fragment>
    }`,
}

function Sparks() {
  const still = useStillness()
  const geometry = useMemo(() => {
    const rand = random(5)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(26 * 3).map(() => rand()), 3))
    return g
  }, [])
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { time: { value: 0 }, size: { value: 14 } }, transparent: true, blending: AdditiveBlending, depthWrite: false,
    vertexShader: `uniform float time, size; varying float life;
      void main(){ life = fract(position.y + time * (.22 + position.z * .2));
        vec3 p = vec3((position.x - .5) * .7 + sin(life * 9. + position.z * 20.) * .06, .15 + life * 1.1, (position.z - .5) * .3);
        vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = size * projectionMatrix[1][1] / -v.z; }`,
    fragmentShader: `varying float life; void main(){ float d = length(gl_PointCoord - .5);
      gl_FragColor = vec4(vec3(1., .55, .15) * smoothstep(.5, .1, d) * (1. - life), 1.); }`,
  }), [])
  useFrame(({ size, viewport }, dt) => {
    material.uniforms.size.value = size.height * viewport.dpr * 0.011
    if (!still) material.uniforms.time.value += dt
  })
  return <points geometry={geometry} material={material} frustumCulled={false} raycast={() => null} />
}
