'use client'

import Link from 'next/link'
import { useState } from 'react'
import { deleteWriting, publishWriting, saveWriting, unpublishWriting } from '../actions'
import { Desk } from './Desk'
import { useAutosave } from './use_autosave'

interface Props { id: string; title: string; body: string; slug: string | null }

export function WritingDesk({ id, title, body, slug }: Props) {
  const [text, setText] = useState({ title, body })
  const [live, setLive] = useState(slug)
  const [busy, setBusy] = useState(false)
  const { state, flush } = useAutosave(text, (t) => saveWriting(id, t.title, t.body))

  const switchLive = async () => {
    setBusy(true)
    if (await flush()) {
      if (live) await unpublishWriting(id)
      setLive(live ? null : await publishWriting(id))
    }
    setBusy(false)
  }

  return (
    <Desk
      back={{ href: '/', name: '‹ Home' }} save={state}
      title={text.title} titlePlaceholder="Title" onTitle={(t) => setText((now) => ({ ...now, title: t }))}
      start={body} placeholder="Write here. Type / for headings, lists and pictures." onBody={(b) => setText((now) => ({ ...now, body: b }))}
      onDelete={() => deleteWriting(id)}
      actions={
        <>
          {live && <Link href={`/writings/${live}`}>View</Link>}
          <button className={live ? 'button plain' : 'button'} disabled={busy} onClick={switchLive}>{live ? 'Unpublish' : 'Publish'}</button>
        </>
      }
    >
      {live && <p className="tools">This is public. Changes show as soon as they are saved.</p>}
    </Desk>
  )
}
