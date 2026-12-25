import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { ShaderMaterial } from 'three'
import { assets } from './assets'
import { ROOM, WINDOW } from './layout'
import { litMaterial } from './lit'
import { useStillness } from './motion'

export function Model() {
  const parts = useMemo(
    () => Object.entries(assets.parts).map(([name, geometry]) => ({ name, geometry, material: litMaterial(assets.pictures[name], name === 'floor') })),
    [],
  )
  return (
    <group>
      {parts.map(({ name, geometry, material }) => <mesh key={name} geometry={geometry} material={material} raycast={() => null} />)}
      <WindowView />
      <Ground />
    </group>
  )
}

const plainVertex = `varying vec2 vUv; varying vec3 vPlace;
  void main(){ vUv = uv; vPlace = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.); }`

function WindowView() {
  const still = useStillness()
  const wide = WINDOW.to - WINDOW.from
  const tall = WINDOW.top - WINDOW.bottom
  const view = useMemo(() => new ShaderMaterial({
    uniforms: { time: { value: 4 } },
    vertexShader: plainVertex,
    fragmentShader: `
      varying vec2 vUv; uniform float time;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 p = vUv;
        vec3 col = mix(vec3(1.5, 1.36, 1.18), vec3(1.05, 1.22, 1.45), smoothstep(.25, 1., p.y));
        for (float i = 0.; i < 3.; i++) {
          float cell = p.x * (17. - i * 4.) + i * 3.7; float id = floor(cell);
          float tree = .46 - i * .09 + hash(vec2(id, i)) * .16 - abs(fract(cell) - .5) * (.26 + i * .05);
          col = mix(col, mix(vec3(1.02, 1.08, 1.14), vec3(.50, .60, .62), i * .5), smoothstep(-.004, .004, tree - p.y));
        }
        col = mix(col, vec3(1.35, 1.38, 1.42), smoothstep(-.006, .006, .17 + sin(p.x * 6.) * .02 - p.y));
        for (float i = 0.; i < 3.; i++) {
          float s = 9. + i * 6.;
          vec2 q = p * vec2(s, s * 1.2) + vec2(sin(time * .4 + i) * .3, time * (1. - i * .12) + i * 3.);
          vec2 c = floor(q); vec2 off = vec2(hash(c), hash(c + 7.)) * .6 - .3;
          col += .6 * smoothstep(.09, .02, length(fract(q) - .5 - off)) * step(.5, hash(c + 3.));
        }
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), [])
  useFrame((_, dt) => {
    if (!still) view.uniforms.time.value += dt
  })
  return (
    <mesh position={[-ROOM.half - 0.16, (WINDOW.top + WINDOW.bottom) / 2, (WINDOW.from + WINDOW.to) / 2]} rotation-y={Math.PI / 2} material={view} raycast={() => null}>
      <planeGeometry args={[wide, tall]} />
    </mesh>
  )
}

/** The plain surface the model stands on, with a soft shadow around the walls. */
function Ground() {
  const material = useMemo(() => new ShaderMaterial({
    vertexShader: plainVertex,
    fragmentShader: `
      varying vec3 vPlace;
      float gap(vec2 p, vec2 size){ vec2 d = abs(p) - size; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
      void main(){
        vec2 p = vPlace.xz + .1;
        vec3 col = mix(vec3(.30, .335, .40), vec3(.085, .10, .135), smoothstep(-16., 22., -(p.x + p.y)));
        float close = exp(-max(0., gap(p, vec2(4.9))) * 1.5);
        // The window's side is bright, so the longer shadow falls towards the viewer.
        float reach = exp(-max(0., gap(p - vec2(1.3, .9), vec2(4.7))) * .55);
        col *= 1. - .55 * close - .36 * reach;
        // Fades into the page before the horizon, which shows when standing at the outer shelves.
        gl_FragColor = vec4(col, 1. - smoothstep(22., 45., length(vPlace.xz)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
  }), [])
  return (
    <mesh position-y={-0.34} rotation-x={-Math.PI / 2} material={material} raycast={() => null}>
      <planeGeometry args={[400, 400]} />
    </mesh>
  )
}
