import '@fontsource/alegreya/latin-500.css'
import '@fontsource/alegreya/latin-700.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './globals.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { SITE } from '../site'

export const metadata: Metadata = { title: { default: SITE.name, template: `%s · ${SITE.name}` }, description: SITE.about }

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
