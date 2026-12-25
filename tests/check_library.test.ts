import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'

function check(change: (lib: any) => void) {
  const lib = JSON.parse(readFileSync('content/library.json', 'utf8'))
  change(lib)
  const file = join(mkdtempSync(join(tmpdir(), 'library-')), 'library.json')
  writeFileSync(file, JSON.stringify(lib))
  return spawnSync('node', ['scripts/check-library.mjs', file], { encoding: 'utf8' })
}

test('accepts the library in the repository', () => {
  expect(check(() => {}).status).toBe(0)
})

test.each<[string, (lib: any) => void, string]>([
  ['a repeated id', (l) => { l.topics[1].id = l.topics[0].id }, 'used twice'],
  ['a missing shelf', (l) => { l.topics[0].shelf = 'nowhere' }, 'does not exist'],
  ['a script link', (l) => { l.topics[0].items[0].url = 'javascript:alert(1)' }, 'not a web address'],
  ['a topic without items', (l) => { l.topics[0].items = [] }, 'at least one saved item'],
])('refuses %s', (_, change, message) => {
  const result = check(change)
  expect(result.status).toBe(1)
  expect(result.stderr).toContain(message)
})
