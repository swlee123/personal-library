'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRef, useState, type DragEvent, type ReactNode, type RefObject } from 'react'
import { missingPictures, readNote, type Note } from '../import_markdown'
import type { EditorHandle } from './Editor'
import { uploadImage } from './upload_image'
import type { SaveState } from './use_autosave'

const Editor = dynamic(() => import('./Editor'), { ssr: false, loading: () => <p className="saving">Opening…</p> })

const SAVE_WORDS: Record<SaveState, string> = {
  saved: 'Saved', saving: 'Saving…', failed: 'Not saved. Check your connection, or sign in again in another tab.',
}
const isNote = (file: File) => /\.(md|markdown|txt)$/i.test(file.name)

interface Props {
  back: { href: string; name: string }
  save: SaveState
  leave: (href: string) => void
  editor: RefObject<EditorHandle | null>
  title: string
  titlePlaceholder: string
  onTitle: (title: string) => void
  start: string
  placeholder: string
  onBody: (body: string) => void
  onDelete: () => Promise<void>
  /** Buttons at the top right. */
  actions?: ReactNode
  children?: ReactNode
}

/** One calm page to write on: a title, the text, and anything passed in between. */
export function Desk({ back, save, leave, editor, title, titlePlaceholder, onTitle, start, placeholder, onBody, onDelete, actions, children }: Props) {
  const picker = useRef<HTMLInputElement>(null)
  const [dropping, setDropping] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState('')

  const bringIn = async (files: File[]) => {
    setNotice('')
    try {
      const { note, missing } = await openNote(files)
      if (!title.trim()) onTitle(note.title)
      editor.current?.add(note.body)
      if (missing.length) setNotice(`Not found: ${missing.join(', ')}. Choose the pictures together with the markdown file.`)
    } catch (e) {
      setNotice((e as Error).message)
    }
  }
  const holdsNote = (e: DragEvent) => [...e.dataTransfer.items].some((i) => i.kind === 'file' && !i.type.startsWith('image/'))

  return (
    <div
      className={dropping ? 'desk dropping' : 'desk'}
      onDragOver={(e) => { if (holdsNote(e)) { e.preventDefault(); setDropping(true) } }}
      onDragLeave={(e) => { if (!e.relatedTarget) setDropping(false) }}
      onDropCapture={(e) => {
        setDropping(false)
        const files = [...e.dataTransfer.files]
        // A picture on its own is dropped into the text by the editor.
        if (!files.some(isNote)) return
        e.preventDefault()
        e.stopPropagation()
        bringIn(files)
      }}
    >
      <header className="bar">
        <Link href={back.href} onNavigate={(e) => { e.preventDefault(); leave(back.href) }}>{back.name}</Link>
        <nav><span className={`saving ${save}`} role="status">{SAVE_WORDS[save]}</span>{actions}</nav>
      </header>
      <main>
        <textarea
          className="title" rows={1} aria-label="Title" placeholder={titlePlaceholder} value={title}
          onChange={(e) => onTitle(e.target.value.replace(/\n/g, ' '))}
        />
        <div className="tools">
          <button onClick={() => picker.current!.click()}>Bring in a markdown file</button>
          {deleting
            ? <><button className="button danger" onClick={onDelete}>Delete for good</button><button onClick={() => setDeleting(false)}>Keep it</button></>
            : <button onClick={() => setDeleting(true)}>Delete</button>}
          <input
            ref={picker} type="file" multiple hidden accept=".md,.markdown,.txt,image/*"
            onChange={(e) => { bringIn([...e.target.files!]); e.target.value = '' }}
          />
        </div>
        {notice && <p className="notice" role="alert">{notice}</p>}
        {children}
        <Editor start={start} placeholder={placeholder} onChange={onBody} onProblem={setNotice} handle={editor} />
      </main>
    </div>
  )
}

async function openNote(files: File[]): Promise<{ note: Note; missing: string[] }> {
  const file = files.find(isNote)
  if (!file) throw new Error('Choose a markdown file, with its pictures if it has any.')
  const text = await file.text()
  const mentioned = files.filter((f) => f.type.startsWith('image/'))
  const pictures = new Map(await Promise.all(mentioned.map(async (f) => [f.name, await uploadImage(f)] as const)))
  const note = readNote(file.name, text, pictures)
  return { note, missing: missingPictures(note.body) }
}
