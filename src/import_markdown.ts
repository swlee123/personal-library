export interface Note { title: string; body: string }

const baseName = (path: string) => decodeURI(path).split(/[\\/]/).at(-1)!

/** Turns a note file, such as one from Obsidian, into a title and plain markdown. `pictures` maps file names to addresses. */
export function readNote(fileName: string, text: string, pictures: Map<string, string>): Note {
  const [, head = '', rest = text] = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(text.replace(/^\uFEFF/, '')) ?? []
  const named = /^title:\s*(['"]?)(.+?)\1\s*$/m.exec(head)?.[2]
  const heading = /^\s*#\s+(.+?)\s*#*\s*(?:\r?\n|$)/.exec(rest)
  const body = (heading && !named ? rest.slice(heading[0].length) : rest)
    .replace(/!\[\[([^\]|#]+)(?:[^\]]*)\]\]/g, (whole, name: string) => picture(name.trim(), '', whole))
    .replace(/!\[([^\]]*)\]\((?!https?:|\/images\/)<?([^)>]+?)>?\)/g, (whole, alt: string, path: string) => picture(path, alt, whole))
    .replace(/(?<!!)\[\[([^\]|]+\|)?([^\]]+)\]\]/g, '$2')
  return { title: named ?? heading?.[1] ?? fileName.replace(/\.(md|markdown)$/i, ''), body: body.trim() }

  function picture(path: string, alt: string, whole: string) {
    const address = pictures.get(baseName(path))
    return address ? `![${alt}](${address})` : whole
  }
}

/** Names of pictures a note mentions that were not brought in with it. */
export const missingPictures = (body: string) => [
  ...[...body.matchAll(/!\[\[([^\]|#]+)/g)].map((m) => baseName(m[1].trim())),
  ...[...body.matchAll(/!\[[^\]]*\]\((?!https?:|\/images\/)<?([^)>]+?)>?\)/g)].map((m) => baseName(m[1])),
]
