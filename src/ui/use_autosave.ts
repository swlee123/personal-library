import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { EditorHandle } from './Editor'

const PAUSE_MS = 900

export type SaveState = 'saved' | 'saving' | 'failed'

/** Saves a moment after the last change. Saves never overlap, so an older text can't replace a newer one. */
export function useAutosave<Value>(value: Value, save: (value: Value) => Promise<unknown>) {
  const [state, setState] = useState<SaveState>('saved')
  const latest = useRef({ value, save })
  latest.current = { value, save }
  const stored = useRef(JSON.stringify(value))
  const running = useRef<Promise<boolean>>(undefined)

  const editor = useRef<EditorHandle>(null)
  const router = useRouter()

  const store = useCallback(async (): Promise<boolean> => {
    if (running.current) await running.current
    const text = JSON.stringify(latest.current.value)
    if (text === stored.current) return true
    setState('saving')
    running.current = latest.current.save(latest.current.value).then(() => true, () => false)
    const worked = await running.current
    running.current = undefined
    if (worked) stored.current = text
    setState(!worked ? 'failed' : JSON.stringify(latest.current.value) === text ? 'saved' : 'saving')
    return worked
  }, [])

  const flush = useCallback(() => {
    flushSync(() => editor.current?.catchUp())
    return store()
  }, [store])

  /** Goes to another page once everything is saved, so that page never shows or edits an older text. */
  const leave = useCallback(async (href: string) => { if (await flush()) router.push(href) }, [flush, router])

  const text = JSON.stringify(value)
  useEffect(() => {
    if (text === stored.current) return
    setState('saving')
    const timer = setTimeout(store, PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text, store])

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      flushSync(() => editor.current?.catchUp())
      if (JSON.stringify(latest.current.value) === stored.current) return
      store()
      e.preventDefault()
    }
    addEventListener('beforeunload', onLeave)
    return () => {
      removeEventListener('beforeunload', onLeave)
      store()
    }
  }, [store])

  return { state, flush, leave, editor }
}
