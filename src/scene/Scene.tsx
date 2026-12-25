import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import { ACESFilmicToneMapping, MathUtils, PCFShadowMap, PMREMGenerator, type PointLight } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { library } from '../library'
import type { View } from '../useView'
import { CameraRig } from './CameraRig'
import { Fireplace } from './Fireplace'
import { Furniture } from './Furniture'
import { shelfCamera } from './layout'
import { Stillness } from './motion'
import { Rack } from './Rack'
import { Room } from './Room'

interface Props {
  view: View
  hovered?: string
  still: boolean
  onHover: (id?: string) => void
  onPick: (id: string) => void
  onReady: () => void
}

// During development, ?step draws frames only when asked, through window.step(seconds).
const STEP = import.meta.env.DEV && new URLSearchParams(location.search).has('step')

export default function Scene({ view, hovered, still, onHover, onPick, onReady }: Props) {
  const slide = useRef(0)
  return (
    <Canvas
      shadows={{ type: PCFShadowMap }}
      dpr={[1, 1.75]}
      frameloop={STEP ? 'never' : 'always'}
      camera={{ position: [0, 2, 6.5], fov: 47, near: 0.05, far: 30 }}
      gl={{ toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      style={{ touchAction: 'none', cursor: hovered ? 'pointer' : 'grab' }}
      aria-hidden
    >
      <Stillness value={still}>
        <color attach="background" args={['#120a06']} />
        <hemisphereLight args={['#ffdcb0', '#5a3018', 0.75]} />
        <Reflections />
        <ReadingLight view={view} slide={slide} />
        <Room />
        <Fireplace />
        <Furniture />
        {library.racks.map((rack, i) => {
          const here = view.shelf?.rack === rack
          const ownsHover = hovered && (here || rack.shelves.some((s) => s.id === hovered))
          return (
            <Rack
              key={rack.id} rack={rack} index={i} slide={slide} onHover={onHover} onPick={onPick}
              activeShelf={here ? view.shelf!.id : undefined}
              hovered={ownsHover ? hovered : undefined}
              openTopic={here ? view.topic?.id : undefined}
            />
          )
        })}
        <CameraRig view={view} slide={slide} />
        <Ready onReady={onReady} />
      </Stillness>
    </Canvas>
  )
}

function Reflections() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const maker = new PMREMGenerator(gl)
    const map = maker.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = map.texture
    scene.environmentIntensity = 0.22
    return () => {
      scene.environment = null
      map.dispose()
      maker.dispose()
    }
  }, [gl, scene])
  return null
}

function ReadingLight({ view, slide }: { view: View; slide: RefObject<number> }) {
  const light = useRef<PointLight>(null)
  useFrame(({ size }, dt) => {
    const l = light.current!
    l.intensity = MathUtils.damp(l.intensity, view.shelf ? 3.2 : 0, 4, dt)
    if (!view.shelf) return
    const { position } = shelfCamera(view.shelf, size.width / size.height, slide.current)
    l.position.copy(position)
    l.position.y += 0.5
  })
  return <pointLight ref={light} color="#ffe0b5" intensity={0} distance={6} />
}

function Ready({ onReady }: { onReady: () => void }) {
  const { advance } = useThree()
  const done = useRef(false)
  useEffect(() => {
    if (!STEP) return
    let now = 0
    Object.assign(window, { step: (seconds: number) => advance((now += seconds)) })
  }, [advance])
  useFrame(() => {
    if (done.current) return
    done.current = true
    // Wait until the first frame is on screen.
    requestAnimationFrame(onReady)
  })
  return null
}
