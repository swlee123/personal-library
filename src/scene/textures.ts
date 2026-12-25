import { CanvasTexture, SRGBColorSpace } from 'three'
import { siteOf, type Item, type Kind } from '../library'
import { random } from './layout'

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void

function paint(w: number, h: number, draw: Draw) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  draw(canvas.getContext('2d')!, canvas.width, canvas.height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

const FACE = 'Alegreya, Georgia, serif'

// Chinese and Japanese have no spaces, so a line may break after any character.
const CJK = '\\u2e80-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef'
const PIECES = new RegExp(`[${CJK}]|[^\\s${CJK}]+\\s*|\\s+`, 'g')

/** Splits text over at most `max` lines and finds the largest size at which it fits. */
function fit(c: CanvasRenderingContext2D, text: string, width: number, height: number, max: number, largest: number) {
  const pieces = text.match(PIECES) ?? []
  for (let size = largest; size > 12; size -= 2) {
    c.font = `700 ${size}px ${FACE}`
    const lines: string[] = ['']
    for (const piece of pieces) {
      const next = lines.at(-1) + piece
      if (c.measureText(next.trimEnd()).width <= width) lines[lines.length - 1] = next
      else lines.push(piece)
    }
    const fits = lines.every((l) => c.measureText(l.trimEnd()).width <= width)
    if (fits && lines.length <= max && lines.length * size <= height) return { lines: lines.map((l) => l.trimEnd()), size }
  }
  return { lines: [text], size: 12 }
}

/** Writes text centred on a point, as large as the box allows. */
function write(c: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, height: number, max: number, largest: number) {
  const { lines, size } = fit(c, text, width, height, max, largest)
  c.textBaseline = 'middle'
  lines.forEach((line, i) => c.fillText(line, x, y + (i - (lines.length - 1) / 2) * size + size * 0.04))
  return lines.length * size
}

const GILT = '#f6d998'
const INK = '#241a14'
const LABEL = '#f3ead6'

type Paint = (c: CanvasRenderingContext2D, w: number, h: number, item: Item, color: string, seed: number) => void

function upright(c: CanvasRenderingContext2D, x: number, y: number, draw: () => void) {
  c.save()
  c.translate(x, y)
  c.rotate(Math.PI / 2)
  c.textAlign = 'center'
  draw()
  c.restore()
}

function playSign(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.beginPath()
  c.moveTo(x - r * 0.75, y - r)
  c.lineTo(x + r, y)
  c.lineTo(x - r * 0.75, y + r)
  c.fill()
}

function branchSign(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.lineWidth = r * 0.24
  c.beginPath()
  c.moveTo(x - r * 0.5, y - r * 0.6)
  c.lineTo(x - r * 0.5, y + r * 0.6)
  c.moveTo(x + r * 0.55, y - r * 0.6)
  c.bezierCurveTo(x + r * 0.55, y + r * 0.2, x - r * 0.5, y, x - r * 0.5, y + r * 0.5)
  c.stroke()
  for (const [dx, dy] of [[-0.5, -0.8], [-0.5, 0.8], [0.55, -0.8]]) {
    c.beginPath()
    c.arc(x + r * dx, y + r * dy, r * 0.27, 0, 7)
    c.fill()
  }
}

const bookSpine: Paint = (c, w, h, item, color) => {
  c.fillStyle = color
  c.fillRect(0, 0, w, h)
  c.fillStyle = GILT
  for (const y of [0.06, 0.085, 0.9, 0.925]) c.fillRect(0, h * y, w, y === 0.085 || y === 0.9 ? 2 : 5)
  upright(c, w / 2, h * 0.49, () => write(c, item.title, 0, 0, h * 0.72, w * 0.78, 2, 92))
}

const videoSpine: Paint = (c, w, h, item, color) => {
  c.fillStyle = '#17151a'
  c.fillRect(0, 0, w, h)
  c.fillStyle = LABEL
  c.fillRect(w * 0.12, h * 0.05, w * 0.76, h * 0.9)
  c.fillStyle = color
  c.fillRect(w * 0.12, h * 0.05, w * 0.76, h * 0.16)
  c.fillStyle = LABEL
  playSign(c, w / 2, h * 0.13, w * 0.17)
  c.fillStyle = INK
  upright(c, w / 2, h * 0.58, () => write(c, item.title, 0, 0, h * 0.68, w * 0.66, 2, 70))
}

const repoSpine: Paint = (c, w, h, item, color) => {
  c.fillStyle = color
  c.fillRect(0, 0, w, h)
  c.fillStyle = LABEL
  c.fillRect(w * 0.14, h * 0.05, w * 0.72, h * 0.62)
  c.fillStyle = INK
  upright(c, w / 2, h * 0.36, () => {
    write(c, item.title, 0, -w * 0.1, h * 0.57, w * 0.4, 1, 72)
    c.font = `500 28px ${FACE}`
    c.fillText(item.by, 0, w * 0.22, h * 0.57)
  })
  // The finger hole that pulls a ring binder off its shelf.
  c.fillStyle = '#0d0a08'
  c.strokeStyle = '#c9ccd0'
  c.lineWidth = w * 0.06
  c.beginPath()
  c.arc(w / 2, h * 0.82, w * 0.2, 0, 7)
  c.fill()
  c.stroke()
}

const bookCover: Paint = (c, w, h, item, color) => {
  c.fillStyle = color
  c.fillRect(0, 0, w, h)
  c.strokeStyle = GILT
  c.lineWidth = 7
  c.strokeRect(38, 38, w - 76, h - 76)
  c.lineWidth = 2
  c.strokeRect(54, 54, w - 108, h - 108)
  c.fillStyle = GILT
  c.textAlign = 'center'
  write(c, item.title, w / 2, h * 0.4, w - 170, h * 0.5, 5, 118)
  write(c, item.by, w / 2, h * 0.84, w - 170, h * 0.12, 2, 46)
}

/** A front page: name of the magazine, headline, a picture and columns of small print. */
const articleCover: Paint = (c, w, h, item, color, seed) => {
  const rand = random(seed * 1e6)
  const edge = w * 0.07
  c.fillStyle = '#f0e8d8'
  c.fillRect(0, 0, w, h)
  c.fillStyle = color
  c.fillRect(0, 0, w, h * 0.15)
  c.textAlign = 'center'
  c.fillStyle = '#fbf6ec'
  write(c, item.by, w / 2, h * 0.075, w - edge * 2, h * 0.11, 1, 92)
  c.fillStyle = INK
  write(c, item.title, w / 2, h * 0.31, w - edge * 2, h * 0.26, 4, 84)
  const column = (w - edge * 3) / 2
  const top = h * 0.48
  const sky = c.createLinearGradient(0, top, 0, top + h * 0.22)
  sky.addColorStop(0, `hsl(${rand() * 360} 28% 62%)`)
  sky.addColorStop(1, '#efd9b0')
  c.fillStyle = sky
  c.fillRect(edge, top, column, h * 0.22)
  c.save()
  c.beginPath()
  c.rect(edge, top, column, h * 0.22)
  c.clip()
  c.fillStyle = 'rgb(40 34 40 / .5)'
  for (let i = 0; i < 4; i++) {
    c.beginPath()
    c.arc(edge + rand() * column, top + h * (0.2 + rand() * 0.12), column * (0.25 + rand() * 0.25), 0, 7)
    c.fill()
  }
  c.restore()
  c.fillStyle = 'rgb(50 40 34 / .5)'
  for (const [x, from] of [[edge, h * 0.73], [edge * 2 + column, top]]) {
    for (let y = from; y < h * 0.95; y += h * 0.018) c.fillRect(x, y, column * (rand() < 0.15 ? 0.6 : 1), h * 0.006)
  }
}

const videoCover: Paint = (c, w, h, item, color, seed) => {
  c.fillStyle = '#17151a'
  c.fillRect(0, 0, w, h)
  const screen = c.createLinearGradient(0, h * 0.06, w, h * 0.42)
  screen.addColorStop(0, color)
  screen.addColorStop(1, `hsl(${seed * 360} 45% 62%)`)
  c.fillStyle = screen
  c.fillRect(w * 0.08, h * 0.05, w * 0.84, h * 0.36)
  c.fillStyle = LABEL
  playSign(c, w / 2, h * 0.23, w * 0.1)
  c.textAlign = 'center'
  write(c, item.title, w / 2, h * 0.6, w * 0.82, h * 0.3, 5, 84)
  c.fillStyle = '#c9bfc6'
  write(c, item.by, w / 2, h * 0.82, w * 0.82, h * 0.07, 1, 44)
  if (item.url) write(c, siteOf(item.url), w / 2, h * 0.9, w * 0.82, h * 0.07, 1, 44)
}

/** A record sleeve, with rings of its own colours for each show. */
const podcastCover: Paint = (c, w, h, item, _color, seed) => {
  const rand = random(seed * 1e6)
  const hue = seed * 360
  const ring = seed * 80 - 5
  c.fillStyle = `hsl(${hue} 30% 24%)`
  c.fillRect(0, 0, w, h)
  const x = w * (0.2 + rand() * 0.6)
  for (let i = 7; i > 0; i--) {
    c.fillStyle = `hsl(${ring + i * 5} ${42 + rand() * 14}% ${i % 2 ? 62 : 40}%)`
    c.beginPath()
    c.arc(x, h, w * 0.082 * i, 0, 7)
    c.fill()
  }
  c.fillStyle = '#fbf2dc'
  c.textAlign = 'center'
  write(c, item.title, w / 2, h * 0.2, w * 0.86, h * 0.26, 2, 112)
  write(c, item.by, w / 2, h * 0.385, w * 0.86, h * 0.07, 1, 40)
}

const repoCover: Paint = (c, w, h, item, color) => {
  c.fillStyle = color
  c.fillRect(0, 0, w, h)
  c.fillStyle = LABEL
  c.fillRect(w * 0.1, h * 0.1, w * 0.8, h * 0.44)
  c.fillStyle = c.strokeStyle = INK
  c.textAlign = 'center'
  branchSign(c, w / 2, h * 0.21, w * 0.09)
  write(c, item.title, w / 2, h * 0.36, w * 0.7, h * 0.14, 2, 96)
  write(c, item.by, w / 2, h * 0.48, w * 0.7, h * 0.06, 1, 46)
}

const SPINES: Partial<Record<Kind, Paint>> = { book: bookSpine, video: videoSpine, repo: repoSpine }
const COVERS: Record<Kind, Paint> = { book: bookCover, article: articleCover, video: videoCover, podcast: podcastCover, repo: repoCover }

/** Things that always face forward have no spine to paint. */
export function spineTexture(kind: Kind, item: Item, color: string, thickness: number, height: number) {
  const spine = SPINES[kind]
  return spine && paint(thickness * 900, height * 900, (c, w, h) => spine(c, w, h, item, color, 0))
}

export function coverTexture(kind: Kind, item: Item, color: string, depth: number, height: number, seed: number) {
  return paint(640, (640 * height) / depth, (c, w, h) => COVERS[kind](c, w, h, item, color, seed))
}

export function signTexture(text: string, style: 'carved' | 'brass') {
  const carved = style === 'carved'
  return paint(carved ? 1024 : 512, carved ? 144 : 72, (c, w, h) => {
    if (carved) {
      c.fillStyle = '#3a2112'
    } else {
      const brass = c.createLinearGradient(0, 0, 0, h)
      brass.addColorStop(0, '#f0cf86')
      brass.addColorStop(1, '#b98a3e')
      c.fillStyle = brass
    }
    c.fillRect(0, 0, w, h)
    c.fillStyle = carved ? GILT : '#2e1a0c'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `${carved ? 700 : 500} ${carved ? 104 : 50}px ${FACE}`
    c.fillText(text, w / 2, h * 0.54, w * 0.94)
  })
}

export function glowTexture() {
  return paint(256, 256, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
    g.addColorStop(0, 'rgb(255 255 255 / 1)')
    g.addColorStop(0.25, 'rgb(255 255 255 / .42)')
    g.addColorStop(0.6, 'rgb(255 255 255 / .09)')
    g.addColorStop(1, 'rgb(255 255 255 / 0)')
    c.fillStyle = g
    c.fillRect(0, 0, w, w)
  })
}
