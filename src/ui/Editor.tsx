'use client'

import '@milkdown/crepe/theme/common/style.css'
import '@milkdown/crepe/theme/frame.css'
import './editor.css'
import { Crepe, CrepeFeature } from '@milkdown/crepe'
import { useEffect, useRef, type RefObject } from 'react'
import { uploadImage } from './upload_image'

export interface EditorHandle { add: (markdown: string) => void }

interface Props {
  start: string
  placeholder: string
  onChange: (markdown: string) => void
  onProblem: (message: string) => void
  handle: RefObject<EditorHandle | null>
}

/** Markdown takes shape as it is typed, on one page. */
export default function Editor({ start, placeholder, onChange, onProblem, handle }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const latest = useRef({ onChange, onProblem })
  latest.current = { onChange, onProblem }

  useEffect(() => {
    const upload = (file: File) => uploadImage(file).catch((e: Error) => {
      latest.current.onProblem(e.message)
      return ''
    })
    const crepe = new Crepe({
      root: root.current,
      defaultValue: start,
      ariaLabel: 'Text',
      // The published page doesn't draw formulas.
      features: { [CrepeFeature.Latex]: false },
      featureConfigs: { [CrepeFeature.Placeholder]: { text: placeholder, mode: 'doc' }, [CrepeFeature.ImageBlock]: { onUpload: upload } },
    })
    crepe.on((listen) => listen.markdownUpdated((_, markdown) => latest.current.onChange(markdown)))
    const ready = crepe.create()
    handle.current = { add: (markdown) => crepe.setMarkdown([crepe.getMarkdown().trim(), markdown].filter(Boolean).join('\n\n')) }
    return () => {
      handle.current = null
      ready.then(() => crepe.destroy())
    }
  }, [])

  return <div ref={root} className="editor" />
}
