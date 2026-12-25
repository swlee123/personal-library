import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { NeutralToneMapping } from 'three'
import { library } from '../library'
import type { View } from '../useView'
import { CameraRig } from './CameraRig'
import { Fire } from './Fire'
import { ROOM_FOV } from './layout'
import { Model } from './Model'
import { Stillness } from './motion'
import { Rack } from './Rack'

interface Props {
  view: View
  hovered?: string
  still: boolean
  onHover: (id?: string) => void
  onPick: (id?: string) => void
  onReady: () => void
}

// During development, ?step draws frames only when asked, through window.step(seconds).
const STEP = import.meta.env.DEV && new URLSearchParams(location.search).has('step')

export default function Scene({ view, hovered, still, onHover, onPick, onReady }: Props) {
  const slide = useRef(0)
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={STEP ? 'never' : 'always'}
      camera={{ fov: ROOM_FOV, far: 250 }}
      gl={{ toneMapping: NeutralToneMapping }}
      style={{ touchAction: 'none', cursor: hovered ? 'pointer' : 'grab' }}
      aria-hidden
    >
      <Stillness value={still}>
        <Model />
        <Fire />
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
        <CameraRig view={view} slide={slide} onPick={onPick} />
        <Ready onReady={onReady} />
      </Stillness>
    </Canvas>
  )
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
