import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { MeshStandardMaterial, ShaderMaterial } from 'three'
import { useStillness } from './motion'
import { ROOM } from './layout'
import { wood } from './materials'
import { paintingTexture } from './textures'

const { halfWidth: W, back, front, height: H } = ROOM
const length = front - back
const middle = (front + back) / 2

export function Room() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, middle]} material={wood.floor} receiveShadow>
        <planeGeometry args={[W * 2, length]} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, H, middle]} material={wood.ceiling}>
        <planeGeometry args={[W * 2, length]} />
      </mesh>
      <mesh position={[0, H / 2, back]} material={wood.wall} receiveShadow>
        <planeGeometry args={[W * 2, H]} />
      </mesh>
      <mesh position={[0, H / 2, front]} rotation-y={Math.PI} material={wood.wall}>
        <planeGeometry args={[W * 2, H]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * W, H / 2, middle]} rotation-y={(-side * Math.PI) / 2} material={wood.wall} receiveShadow>
          <planeGeometry args={[length, H]} />
        </mesh>
      ))}
      {[-3, -1, 1, 3, 5].map((z) => (
        <mesh key={z} position={[0, H - 0.13, z]} material={wood.dark}>
          <boxGeometry args={[W * 2, 0.26, 0.24]} />
        </mesh>
      ))}
      <mesh position={[0, H - 0.3, middle]} material={wood.dark}>
        <boxGeometry args={[0.3, 0.2, length]} />
      </mesh>
      <SnowWindow />
      <Painting />
    </group>
  )
}

const snowShader = {
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `
    varying vec2 vUv; uniform float time;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float ridge(float x, float s){ return sin(x * 7. + s) * .035 + sin(x * 17. + s * 2.) * .014; }
    void main(){
      vec2 p = vUv;
      vec3 col = mix(vec3(.20, .36, .52), vec3(.035, .08, .19), smoothstep(.2, 1., p.y));
      float moon = length((p - vec2(.68, .76)) * vec2(1., 1.25));
      col += vec3(.9, .92, .8) * smoothstep(.075, .068, moon) + vec3(.25, .33, .4) * exp(-moon * 7.);
      col = mix(col, vec3(.10, .20, .31), step(p.y, .36 + ridge(p.x, 1.)));
      float cell = p.x * 11.; float id = floor(cell);
      float tree = .30 + hash(vec2(id, 4.)) * .13 - abs(fract(cell) - .5) * .28;
      col = mix(col, vec3(.03, .09, .12), step(p.y, tree));
      col = mix(col, vec3(.45, .58, .70), step(p.y, .19 + ridge(p.x, 4.)));
      for (float i = 0.; i < 4.; i++) {
        float s = 9. + i * 6.;
        vec2 q = p * vec2(s, s * 1.3) + vec2(sin(time * .4 + i) * .3, time * (1.3 - i * .12) + i * 3.);
        vec2 c = floor(q); vec2 f = fract(q) - .5;
        vec2 off = vec2(hash(c), hash(c + 7.)) * .6 - .3;
        col += vec3(.75) * smoothstep(.09, .02, length(f - off)) * step(.45, hash(c + 3.));
      }
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`,
}

function SnowWindow() {
  const still = useStillness()
  const sky = useMemo(() => new ShaderMaterial({ ...snowShader, uniforms: { time: { value: 4 } } }), [])
  useFrame((_, dt) => {
    if (!still) sky.uniforms.time.value += dt
  })
  const w = 1.5
  const h = 2
  return (
    <group position={[W, 2, 0]} rotation-y={-Math.PI / 2}>
      <mesh position-z={0.02} material={sky}>
        <planeGeometry args={[w, h]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[(s * w) / 2, 0, 0.07]} material={wood.dark}><boxGeometry args={[0.12, h + 0.24, 0.16]} /></mesh>
          <mesh position={[0, (s * h) / 2, 0.07]} material={wood.dark}><boxGeometry args={[w, 0.12, 0.16]} /></mesh>
          <mesh position={[0, s * 0.33, 0.05]} material={wood.dark}><boxGeometry args={[w, 0.035, 0.05]} /></mesh>
        </group>
      ))}
      <mesh position-z={0.05} material={wood.dark}><boxGeometry args={[0.045, h, 0.06]} /></mesh>
      <mesh position={[0, -h / 2 - 0.1, 0.14]} material={wood.dark}><boxGeometry args={[w + 0.4, 0.07, 0.32]} /></mesh>
      <pointLight position={[0, 0.2, 0.7]} color="#7fb2e6" intensity={2.6} distance={4} />
    </group>
  )
}

function Painting() {
  const canvas = useMemo(() => new MeshStandardMaterial({ map: paintingTexture(), roughness: 0.7 }), [])
  return (
    <group position={[-W, 2.1, 0]} rotation-y={Math.PI / 2}>
      <mesh position-z={0.04} material={wood.dark}><boxGeometry args={[1.56, 1.14, 0.08]} /></mesh>
      <mesh position-z={0.085} material={canvas}><planeGeometry args={[1.36, 0.94]} /></mesh>
    </group>
  )
}
