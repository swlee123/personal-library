'use client'

import './library.css'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { fillShelves, type Item } from '../library'

// The room reads the address and the graphics card, so it can only be drawn in the browser.
const LibraryRoom = dynamic(() => import('./LibraryRoom').then((m) => m.LibraryRoom), { ssr: false })

export function Library({ items }: { items: Item[] }) {
  useState(() => fillShelves(items))
  return <LibraryRoom />
}
