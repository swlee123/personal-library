import { useMemo } from 'react'
import { MeshStandardMaterial } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { brass, glowMaterial, iron, paper, wood } from './materials'
import { rugTexture } from './textures'

const leather = new MeshStandardMaterial({ color: '#2f5a48', roughness: 0.55 })
const cushion = new MeshStandardMaterial({ color: '#c08a45', roughness: 0.95 })

export function Furniture() {
  return (
    <group>
      <Rug />
      <Armchair position={[-1.75, 0, -0.55]} turn={2.5} />
      <Armchair position={[1.75, 0, -0.55]} turn={-2.5} />
      <SideTable position={[-0.02, 0, 0.55]} />
      <Chandelier />
    </group>
  )
}

function Rug() {
  const material = useMemo(() => new MeshStandardMaterial({ map: rugTexture(), roughness: 1 }), [])
  return (
    <mesh position={[0, 0.012, -0.2]} rotation-x={-Math.PI / 2} material={material} receiveShadow>
      <circleGeometry args={[2.35, 72]} />
    </mesh>
  )
}

/** Faces +z before turning. */
function Armchair({ position, turn }: { position: [number, number, number]; turn: number }) {
  const parts = useMemo(() => ({
    seat: new RoundedBoxGeometry(0.72, 0.24, 0.72, 4, 0.08),
    base: new RoundedBoxGeometry(0.92, 0.24, 0.8, 3, 0.05),
    back: new RoundedBoxGeometry(0.94, 0.86, 0.22, 4, 0.1),
    arm: new RoundedBoxGeometry(0.19, 0.42, 0.82, 4, 0.09),
    pillow: new RoundedBoxGeometry(0.42, 0.36, 0.14, 4, 0.07),
  }), [])
  return (
    <group position={position} rotation-y={turn}>
      <mesh geometry={parts.base} position-y={0.28} material={leather} castShadow receiveShadow />
      <mesh geometry={parts.seat} position={[0, 0.45, 0.06]} material={leather} castShadow receiveShadow />
      <mesh geometry={parts.back} position={[0, 0.78, -0.36]} rotation-x={-0.14} material={leather} castShadow receiveShadow />
      <mesh geometry={parts.pillow} position={[0.08, 0.7, -0.16]} rotation={[-0.25, 0.1, 0.12]} material={cushion} castShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={parts.arm} position={[s * 0.44, 0.52, 0]} material={leather} castShadow receiveShadow />
          {[-0.32, 0.32].map((z) => (
            <mesh key={z} position={[s * 0.38, 0.08, z]} material={wood.dark}><cylinderGeometry args={[0.035, 0.022, 0.16, 12]} /></mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function SideTable({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position-y={0.44} material={wood.rack} castShadow receiveShadow><cylinderGeometry args={[0.46, 0.44, 0.05, 40]} /></mesh>
      <mesh position-y={0.22} material={wood.dark} castShadow><cylinderGeometry args={[0.05, 0.07, 0.42, 16]} /></mesh>
      <mesh position-y={0.025} material={wood.dark}><cylinderGeometry args={[0.24, 0.28, 0.05, 24]} /></mesh>
      <group position={[-0.1, 0.485, 0.05]} rotation-y={0.35}>
        <mesh position-y={-0.01}><boxGeometry args={[0.44, 0.012, 0.3]} /><meshStandardMaterial color="#8c2f2a" roughness={0.7} /></mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.103, 0.012, 0]} rotation-z={s * -0.09} material={paper}><boxGeometry args={[0.205, 0.022, 0.275]} /></mesh>
        ))}
      </group>
      <mesh position={[0.25, 0.52, -0.08]} castShadow><cylinderGeometry args={[0.05, 0.043, 0.11, 24]} /><meshStandardMaterial color="#d8cdb8" roughness={0.4} /></mesh>
      <mesh position={[0.25, 0.576, -0.08]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.043, 24]} /><meshStandardMaterial color="#3a1c0c" roughness={0.3} /></mesh>
    </group>
  )
}

function Chandelier() {
  const halo = useMemo(() => glowMaterial('#ffbf70', 0.6), [])
  const bulbs = 6
  return (
    <group position={[0, 3.42, 0.6]}>
      <mesh position-y={0.42} material={iron}><cylinderGeometry args={[0.014, 0.014, 0.85, 8]} /></mesh>
      <mesh rotation-x={Math.PI / 2} material={iron}><torusGeometry args={[0.62, 0.022, 10, 60]} /></mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[0, (i * Math.PI) / 3, Math.PI / 2]} material={iron}><cylinderGeometry args={[0.012, 0.012, 1.24, 8]} /></mesh>
      ))}
      {Array.from({ length: bulbs }, (_, i) => {
        const a = ((i + 0.5) / bulbs) * Math.PI * 2
        return (
          <group key={i} position={[Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62]}>
            <mesh material={brass}><cylinderGeometry args={[0.03, 0.045, 0.07, 14]} /></mesh>
            <mesh position-y={0.09}><sphereGeometry args={[0.052, 16, 14]} /><meshBasicMaterial color="#ffe2a8" toneMapped={false} /></mesh>
            <mesh position={[0, 0.09, 0.05]} material={halo}><planeGeometry args={[0.55, 0.55]} /></mesh>
          </group>
        )
      })}
      <pointLight
        position-y={-0.7} color="#ffcf96" intensity={30} castShadow
        shadow-mapSize={[1024, 1024]} shadow-camera-near={0.2} shadow-camera-far={12} shadow-bias={-0.004} shadow-radius={5} shadow-autoUpdate={false} shadow-needsUpdate
      />
    </group>
  )
}
