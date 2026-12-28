import { defineConfig } from 'vitest/config'

// Next removes this guard itself. Outside Next it would refuse to load.
export default defineConfig({ test: { alias: { 'server-only': new URL('tests/empty.ts', import.meta.url).pathname } } })
