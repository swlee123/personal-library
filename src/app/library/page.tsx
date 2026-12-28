import type { Metadata } from 'next'
import { libraryItems } from '../../server/library_items'
import { Library } from '../../ui/Library'

export const metadata: Metadata = { title: 'Library', robots: { index: false } }

export default async function Page() {
  return <Library items={await libraryItems()} />
}
