'use client'

import { useEffect, useState } from 'react'
import { deleteProject, saveProject, shareProject, stopSharingProject } from '../actions'
import { STATUSES, type ProjectText, type Status } from '../projects'
import { Desk } from './Desk'
import { useAutosave } from './use_autosave'

interface Props { id: string; text: ProjectText; shareToken: string | null }

/** A half-typed address waits until it is one. */
const isAddress = (url: string) => /^https?:\/\/\S+\.\S+/.test(url)

export function ProjectDesk({ id, text: start, shareToken }: Props) {
  const [text, setText] = useState(start)
  const [token, setToken] = useState(shareToken)
  const [copied, setCopied] = useState(false)
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(location.origin), [])
  const change = (part: Partial<ProjectText>) => setText((now) => ({ ...now, ...part }))
  const { state, flush, leave, editor } = useAutosave({ ...text, url: isAddress(text.url) ? text.url : '' }, (t) => saveProject(id, t))
  const link = `${origin}/share/${token}`

  return (
    <Desk
      back={{ href: '/projects', name: '‹ Projects' }} save={state} leave={leave} editor={editor}
      title={text.title} titlePlaceholder="Project name" onTitle={(title) => change({ title })}
      start={start.body} placeholder="Goals, progress, what is next. Type / for headings, lists and pictures." onBody={(body) => change({ body })}
      onDelete={() => deleteProject(id)}
    >
      <div className="fields">
        <label htmlFor="status">Status</label>
        <select id="status" value={text.status} onChange={(e) => change({ status: e.target.value as Status })}>
          {Object.entries(STATUSES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        <label htmlFor="summary">Short summary</label>
        <textarea id="summary" value={text.summary} maxLength={280} placeholder="Shown on its card" onChange={(e) => change({ summary: e.target.value })} />
        <label htmlFor="url">Link</label>
        <input id="url" type="url" value={text.url} placeholder="https://" onChange={(e) => change({ url: e.target.value })} />
        <label htmlFor="share">Show someone</label>
        {token ? (
          <div className="link">
            <input id="share" readOnly value={link} onFocus={(e) => e.target.select()} />
            <button className="button" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy'}</button>
            <button className="button plain" onClick={async () => { await stopSharingProject(id); setToken(null); setCopied(false) }}>Stop</button>
          </div>
        ) : (
          <div><button id="share" className="button plain" onClick={async () => { if (await flush()) setToken(await shareProject(id)) }}>Make a private link</button></div>
        )}
      </div>
      {token && <p className="tools">Anyone with the link can read this project, and nothing else. Stop turns the link off.</p>}
    </Desk>
  )
}
