import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, MeshStandardMaterial, Object3D,
  ShaderMaterial, type PointLight,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { random, ROOM } from './layout'
import { brass, glowMaterial, wood } from './materials'
import { useStillness } from './motion'

const WIDTH = 2.7
const DEPTH = 0.62
const OPEN_W = 1.44
const OPEN_BOTTOM = 0.26
const ROW = 0.26
const OPEN_TOP = OPEN_BOTTOM + ROW * 5

const soot = new MeshStandardMaterial({ color: '#160d09', roughness: 1 })
const mortar = new MeshStandardMaterial({ color: '#4b4038', roughness: 1 })
const slab = new MeshStandardMaterial({ color: '#7d7268', roughness: 0.85 })
const bark = new MeshStandardMaterial({ color: '#4a2a17', roughness: 1 })
const ember = new MeshStandardMaterial({ color: '#3a1408', emissive: '#ff4d0d', emissiveIntensity: 2.2, roughness: 1 })

export function Fireplace() {
  return (
    <group position={[0, 0, ROOM.back]}>
      <Stones />
      <mesh position={[0, ROOM.height / 2, DEPTH * 0.12]} material={soot}><boxGeometry args={[WIDTH - 0.1, ROOM.height, 0.1]} /></mesh>
      <mesh position={[0, (OPEN_TOP + ROOM.height) / 2, DEPTH / 2]} material={mortar} castShadow>
        <boxGeometry args={[WIDTH - 0.08, ROOM.height - OPEN_TOP, DEPTH - 0.04]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * (WIDTH + OPEN_W)) / 4, OPEN_TOP / 2, DEPTH / 2]} material={mortar} castShadow>
          <boxGeometry args={[(WIDTH - OPEN_W) / 2 - 0.04, OPEN_TOP, DEPTH - 0.04]} />
        </mesh>
      ))}
      <mesh position={[0, OPEN_BOTTOM / 2, 0.6]} material={slab} receiveShadow castShadow>
        <boxGeometry args={[WIDTH + 0.3, OPEN_BOTTOM, 1.2]} />
      </mesh>
      <mesh position={[0, OPEN_TOP + 0.12, DEPTH / 2 + 0.12]} material={wood.dark} castShadow>
        <boxGeometry args={[WIDTH + 0.34, 0.22, DEPTH + 0.24]} />
      </mesh>
      <Mantel />
      <Fire />
    </group>
  )
}

function Stones() {
  const ref = useRef<InstancedMesh>(null)
  const stones = useMemo(() => {
    const rand = random(21)
    const list: { x: number; y: number; w: number; z: number; tone: number; warm: number }[] = []
    for (let y = 0; y < ROOM.height; y += ROW) {
      const beside = y > OPEN_BOTTOM - 0.05 && y < OPEN_TOP - 0.05
      const runs = beside ? [[-WIDTH / 2, -OPEN_W / 2], [OPEN_W / 2, WIDTH / 2]] : [[-WIDTH / 2, WIDTH / 2]]
      for (const [from, to] of runs) {
        let x = from
        while (x < to - 0.01) {
          let w = 0.24 + rand() * 0.3
          if (to - x - w < 0.18) w = to - x
          list.push({ x: x + w / 2, y: y + ROW / 2, w, z: rand() * 0.05, tone: 0.3 + rand() * 0.17, warm: rand() })
          x += w
        }
      }
    }
    return list
  }, [])
  const geometry = useMemo(() => new RoundedBoxGeometry(1, 1, 1, 2, 0.09), [])

  useLayoutEffect(() => {
    const at = new Object3D()
    const color = new Color()
    stones.forEach((s, i) => {
      at.position.set(s.x, s.y, DEPTH / 2 + s.z)
      at.scale.set(s.w - 0.018, ROW - 0.018, DEPTH)
      at.updateMatrix()
      ref.current!.setMatrixAt(i, at.matrix)
      ref.current!.setColorAt(i, color.setHSL(0.06 + s.warm * 0.03, 0.12 + s.warm * 0.1, s.tone))
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [stones])

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, stones.length]} receiveShadow>
      <meshStandardMaterial roughness={0.95} />
    </instancedMesh>
  )
}

function Mantel() {
  const flame = useMemo(() => glowMaterial('#ffb14d', 0.9), [])
  const y = OPEN_TOP + 0.23
  return (
    <group position={[0, y, DEPTH + 0.08]}>
      {[-1.12, -0.96, 1.05].map((x, i) => {
        const h = [0.26, 0.17, 0.22][i]
        return (
          <group key={x} position-x={x}>
            <mesh position-y={0.015} material={brass}><cylinderGeometry args={[0.06, 0.07, 0.03, 20]} /></mesh>
            <mesh position-y={0.03 + h / 2}>
              <cylinderGeometry args={[0.03, 0.03, h, 16]} />
              <meshStandardMaterial color="#f3e6cc" emissive="#ff9a3d" emissiveIntensity={0.18} roughness={0.7} />
            </mesh>
            <mesh position-y={0.065 + h} scale={[0.6, 1.7, 0.6]}>
              <sphereGeometry args={[0.018, 10, 10]} />
              <meshBasicMaterial color="#fff0b8" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.07 + h, 0.02]} material={flame}><planeGeometry args={[0.4, 0.4]} /></mesh>
          </group>
        )
      })}
      <Clock />
    </group>
  )
}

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
    <group position={[0, 0.72, -0.02]}>
      <mesh rotation-x={Math.PI / 2} material={brass}><cylinderGeometry args={[0.35, 0.35, 0.07, 48]} /></mesh>
      <group position-z={0.04}>
        <mesh><circleGeometry args={[0.305, 48]} /><meshStandardMaterial color="#efe2c4" roughness={0.8} /></mesh>
        {Array.from({ length: 12 }, (_, i) => (
          <group key={i} rotation-z={(i / 12) * Math.PI * 2}>
            <mesh position={[0, 0.255, 0.003]}><planeGeometry args={[i % 3 ? 0.012 : 0.024, 0.05]} /><meshBasicMaterial color="#20140c" /></mesh>
          </group>
        ))}
        {hand(hours / 12, 0.16, 0.022)}
        {hand(minutes / 60, 0.23, 0.014)}
      </group>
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

function Fire() {
  const still = useStillness()
  const light = useRef<PointLight>(null)
  const flames = useMemo(
    () => [0.2, 0.55, 0.9].map((seed) => new ShaderMaterial({
      ...flameShader, uniforms: { time: { value: 2 }, seed: { value: seed } },
      transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    })), [])
  const halo = useMemo(() => glowMaterial('#ff7a22', 0.5), [])

  useFrame((_, dt) => {
    if (still) return
    for (const f of flames) f.uniforms.time.value += dt
    const t = flames[0].uniforms.time.value
    const flicker = Math.sin(t * 9.1) * 0.05 + Math.sin(t * 15.7 + 1) * 0.04 + Math.sin(t * 3.3) * 0.07
    light.current!.intensity = 27 * (1 + flicker)
    halo.opacity = 0.5 + flicker
  })

  const z = 0.46
  return (
    <group position={[0, OPEN_BOTTOM, 0]}>
      <mesh position={[0, 0.06, z]} rotation-x={Math.PI / 2} scale={[1, 0.52, 1]} material={slab}><torusGeometry args={[0.55, 0.075, 10, 40]} /></mesh>
      <mesh position={[0, 0.05, z]} scale={[1, 1, 0.5]} material={ember}><cylinderGeometry args={[0.5, 0.5, 0.05, 30]} /></mesh>
      {([[-0.1, 0.14, 0.1, 0.22, 0], [0.1, 0.15, -0.1, -0.28, 0], [0, 0.27, 0, 0.5, 0.12]] as const).map(([x, y, dz, turn, tilt], i) => (
        <mesh key={i} position={[x, y, z + dz]} rotation={[0, turn, Math.PI / 2 + tilt]} material={bark}>
          <cylinderGeometry args={[0.07, 0.08, 0.82, 12]} />
        </mesh>
      ))}
      {flames.map((material, i) => (
        <mesh key={i} position={[(i - 1) * 0.07, 0.55, z + (i - 1) * 0.11]} rotation-y={(i - 1) * 0.35} material={material}>
          <planeGeometry args={[1.05, 1.0 - i * 0.08]} />
        </mesh>
      ))}
      <mesh position={[0, 0.45, 0.75]} material={halo}><planeGeometry args={[3, 2.6]} /></mesh>
      <Sparks />
      <pointLight
        ref={light} position={[0, 0.66, 0.5]} color="#ff9448" intensity={27} castShadow
        shadow-mapSize={[1024, 1024]} shadow-camera-near={0.15} shadow-camera-far={12} shadow-bias={-0.004} shadow-radius={5} shadow-autoUpdate={false} shadow-needsUpdate
      />
    </group>
  )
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
    uniforms: { time: { value: 0 } }, transparent: true, blending: AdditiveBlending, depthWrite: false,
    vertexShader: `uniform float time; varying float life;
      void main(){ life = fract(position.y + time * (.22 + position.z * .2));
        vec3 p = vec3((position.x - .5) * .7 + sin(life * 9. + position.z * 20.) * .06, .15 + life * 1.1, .46 + (position.z - .5) * .3);
        vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = 26. / -v.z; }`,
    fragmentShader: `varying float life; void main(){ float d = length(gl_PointCoord - .5);
      gl_FragColor = vec4(vec3(1., .55, .15) * smoothstep(.5, .1, d) * (1. - life), 1.); }`,
  }), [])
  useFrame((_, dt) => {
    if (!still) material.uniforms.time.value += dt
  })
  return <points geometry={geometry} material={material} frustumCulled={false} />
}
