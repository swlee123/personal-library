'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { WritingStatus, WritingText } from '../server/writings'
import { archiveWriting, deleteWriting, publishWriting, saveWriting } from '../actions'
import { Desk } from './Desk'
import { useAutosave } from './use_autosave'

interface Props { id: string; text: WritingText; slug: string | null; status: WritingStatus; subjects: string[] }

export function WritingDesk({ id, text: start, slug, status, subjects }: Props) {
  const [text, setText] = useState(start)
  const [live, setLive] = useState({ status, slug })
  const [busy, setBusy] = useState(false)
  const { state, flush, leave, editor } = useAutosave(text, (t) => saveWriting(id, t))
  const change = (part: Partial<WritingText>) => setText((now) => ({ ...now, ...part }))

  const published = live.status === 'published'

  const switchLive = async () => {
    setBusy(true)
    if (await flush()) {
      if (published) {
        await archiveWriting(id)
        setLive({ ...live, status: 'archived' })
      } else setLive({ status: 'published', slug: await publishWriting(id) })
    }
    setBusy(false)
  }

  return (
    <Desk
      back={{ href: '/write', name: '‹ Writings' }} save={state} leave={leave} editor={editor}
      title={text.title} titlePlaceholder="Title" onTitle={(title) => change({ title })}
      start={start.body} placeholder="Write here. Type / for headings, lists and pictures." onBody={(body) => change({ body })}
      onDelete={() => deleteWriting(id)}
      actions={
        <>
          {published && <Link href={`/writings/${live.slug}`} onNavigate={(e) => { e.preventDefault(); leave(`/writings/${live.slug}`) }}>View</Link>}
          <button className={published ? 'button plain' : 'button'} disabled={busy} onClick={switchLive}>{published ? 'Archive' : live.status === 'archived' ? 'Publish again' : 'Publish'}</button>
        </>
      }
    >
      <div className="fields">
        <label htmlFor="subject">Subject</label>
        <input id="subject" list="subjects" value={text.subject} maxLength={40} placeholder="Optional, such as food" onChange={(e) => change({ subject: e.target.value })} />
        <datalist id="subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
      </div>
      {published && <p className="tools">This is public. Changes show as soon as they are saved.</p>}
      {live.status === 'archived' && <p className="tools">This is archived. Only you can see it.</p>}
    </Desk>
  )
}
