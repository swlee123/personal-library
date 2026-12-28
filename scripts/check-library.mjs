// Checks content/library.json before every build, so that bad data never reaches the site.
import { readFileSync } from 'node:fs'

const file = process.argv[2] ?? new URL('../content/library.json', import.meta.url)
const lib = JSON.parse(readFileSync(file, 'utf8'))
const errors = []
const ids = new Set()
const KINDS = ['book', 'article', 'video', 'podcast', 'repo']

function claim(id, where) {
  // Ids become the page's #address, so they must be short, plain and unique.
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id ?? '')) errors.push(`${where}: id "${id}" must be lowercase words joined by hyphens`)
  if (ids.has(id)) errors.push(`${where}: id "${id}" is used twice`)
  ids.add(id)
}

if (lib.racks.length > 5) errors.push('The room has space for 5 racks')
const shelves = new Set()
for (const rack of lib.racks) {
  claim(rack.id, `rack ${rack.name}`)
  if (!/^#[0-9a-f]{6}$/i.test(rack.color)) errors.push(`rack ${rack.name}: color must look like #1f5a7a`)
  if (!KINDS.includes(rack.kind)) errors.push(`rack ${rack.name}: unknown kind "${rack.kind}"`)
  if (rack.shelves.length > 3) errors.push(`rack ${rack.name}: a rack holds 3 shelves`)
  for (const shelf of rack.shelves) {
    claim(shelf.id, `shelf ${shelf.name}`)
    shelves.add(shelf.id)
  }
}
for (const item of lib.items) {
  const where = `item ${item.title}`
  claim(item.id, where)
  for (const field of ['title', 'by', 'summary']) if (!item[field]) errors.push(`${where}: needs a ${field}`)
  if (!shelves.has(item.shelf)) errors.push(`${where}: shelf "${item.shelf}" does not exist`)
  if (item.url && !/^https?:\/\//.test(item.url)) errors.push(`${where}: "${item.url}" is not a web address`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.addedAt)) errors.push(`${where}: addedAt must look like 2026-12-25`)
  if (item.minutes !== undefined && !(item.minutes > 0)) errors.push(`${where}: minutes must be a number above 0`)
}

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`Library OK: ${lib.racks.length} racks, ${shelves.size} shelves, ${lib.items.length} items`)
