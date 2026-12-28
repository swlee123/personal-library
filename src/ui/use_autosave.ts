import { useCallback, useEffect, useRef, useState } from 'react'

const PAUSE_MS = 900

export type SaveState = 'saved' | 'saving' | 'failed'

/** Saves a moment after the last change. Saves never overlap, so an older text can't replace a newer one. */
export function useAutosave<Value>(value: Value, save: (value: Value) => Promise<unknown>) {
  const [state, setState] = useState<SaveState>('saved')
  const latest = useRef({ value, save })
  latest.current = { value, save }
  const stored = useRef(JSON.stringify(value))
  const running = useRef<Promise<boolean>>(undefined)

  const flush = useCallback(async (): Promise<boolean> => {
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

  const text = JSON.stringify(value)
  useEffect(() => {
    if (text === stored.current) return
    setState('saving')
    const timer = setTimeout(flush, PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text, flush])

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (JSON.stringify(latest.current.value) === stored.current) return
      flush()
      e.preventDefault()
    }
    addEventListener('beforeunload', onLeave)
    return () => {
      removeEventListener('beforeunload', onLeave)
      flush()
    }
  }, [flush])

  return { state, flush }
}
