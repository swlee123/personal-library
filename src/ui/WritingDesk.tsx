'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { WritingText } from '../server/writings'
import { deleteWriting, publishWriting, saveWriting, unpublishWriting } from '../actions'
import { Desk } from './Desk'
import { useAutosave } from './use_autosave'

interface Props { id: string; text: WritingText; slug: string | null; subjects: string[] }

export function WritingDesk({ id, text: start, slug, subjects }: Props) {
  const [text, setText] = useState(start)
  const [live, setLive] = useState(slug)
  const [busy, setBusy] = useState(false)
  const { state, flush } = useAutosave(text, (t) => saveWriting(id, t))
  const change = (part: Partial<WritingText>) => setText((now) => ({ ...now, ...part }))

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
      title={text.title} titlePlaceholder="Title" onTitle={(title) => change({ title })}
      start={start.body} placeholder="Write here. Type / for headings, lists and pictures." onBody={(body) => change({ body })}
      onDelete={() => deleteWriting(id)}
      actions={
        <>
          {live && <Link href={`/writings/${live}`}>View</Link>}
          <button className={live ? 'button plain' : 'button'} disabled={busy} onClick={switchLive}>{live ? 'Unpublish' : 'Publish'}</button>
        </>
      }
    >
      <div className="fields">
        <label htmlFor="subject">Subject</label>
        <input id="subject" list="subjects" value={text.subject} maxLength={40} placeholder="Optional, such as food" onChange={(e) => change({ subject: e.target.value })} />
        <datalist id="subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
      </div>
      {live && <p className="tools">This is public. Changes show as soon as they are saved.</p>}
    </Desk>
  )
}
