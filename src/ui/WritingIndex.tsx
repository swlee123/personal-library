'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { SITE } from '../site'
import { countSubjects } from '../subjects'

const NEWEST = 5
const MENU_WIDTH = 380
const EDGE = 24

interface Entry { slug: string; title: string; subject: string; date: string }

/** The sentence with the subjects in it, and the writings it filters. */
export function WritingIndex({ writings }: { writings: Entry[] }) {
  const [subject, setSubject] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState(false)
  const [shift, setShift] = useState(0)
  const picker = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPress = (e: PointerEvent) => { if (!picker.current!.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current!.focus()
    }
    addEventListener('pointerdown', onPress)
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('pointerdown', onPress)
      removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = () => {
    // The words can end anywhere on the line, so the menu moves left when it would leave the screen.
    const { left } = picker.current!.getBoundingClientRect()
    setShift(Math.max(EDGE, Math.min(left, document.documentElement.clientWidth - EDGE - MENU_WIDTH)) - left)
    setOpen(!open)
  }
  const pick = (name: string | null) => {
    setSubject(name)
    setAll(false)
    setOpen(false)
    button.current!.focus()
  }

  const subjects = countSubjects(writings)
  const found = subject ? writings.filter((w) => w.subject === subject) : writings
  const choices = [{ name: null, count: writings.length }, ...subjects]

  return (
    <>
      <h1>
        {SITE.sentence}{' '}
        {subjects.length ? (
          <span className="picker" ref={picker}>
            <button ref={button} aria-expanded={open} onClick={toggle}>
              {subject ?? SITE.everything}
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 5.5 8 10.5 13 5.5" /></svg>
            </button>
            {open && (
              <span className="menu" style={{ left: shift }}>
                {choices.map(({ name, count }) => (
                  <button key={name} aria-current={name === subject || undefined} onClick={() => pick(name)}><span>{name ?? SITE.everything}</span><span>{count}</span></button>
                ))}
              </span>
            )}
          </span>
        ) : SITE.everything}
      </h1>
      <main>
        {(all ? found : found.slice(0, NEWEST)).map((w) => (
          <Link key={w.slug} className="row" href={`/writings/${w.slug}`}><span>{w.title || 'Untitled'}</span><span>{w.date}</span></Link>
        ))}
        {!writings.length && <p>Nothing here yet.</p>}
        {!all && found.length > NEWEST && <button className="more" onClick={() => setAll(true)}>Show all {found.length} writings</button>}
      </main>
    </>
  )
}
