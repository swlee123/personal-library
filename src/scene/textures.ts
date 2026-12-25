import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import type { Topic } from '../library'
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

/** Wood in boards that run up the picture. Tint it with the material's colour. */
export function woodTexture(boards: number, seed: number, seam = 0.55) {
  const texture = paint(1024, 1024, (c, w, h) => {
    const rand = random(seed)
    const board = w / boards
    for (let i = 0; i < boards; i++) {
      const x0 = i * board
      const light = 70 + rand() * 16
      c.save()
      c.beginPath()
      c.rect(x0, 0, board, h)
      c.clip()
      c.fillStyle = `hsl(28 34% ${light}%)`
      c.fillRect(x0, 0, board, h)
      // Long grain lines that wander a little, and meet at top and bottom so the picture tiles.
      const lines = Math.round(board / 3.2)
      for (let n = 0; n < lines; n++) {
        const x = x0 + rand() * board
        const sway = (rand() - 0.5) * 16
        c.strokeStyle = `hsl(${20 + rand() * 12} 42% ${light - 12 - rand() * 26}% / ${0.12 + rand() * 0.3})`
        c.lineWidth = 0.6 + rand() * 2.4
        c.beginPath()
        c.moveTo(x, 0)
        c.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h)
        c.stroke()
      }
      c.fillStyle = `rgb(35 16 6 / ${seam})`
      c.fillRect(x0, 0, 2.5, h)
      const joint = rand() * h
      if (boards > 4) c.fillRect(x0, joint, board, 2.5)
      c.restore()
    }
  })
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

export function rugTexture() {
  return paint(1024, 1024, (c, w) => {
    const r = w / 2
    const ring = (radius: number, color: string) => {
      c.fillStyle = color
      c.beginPath()
      c.arc(r, r, r * radius, 0, Math.PI * 2)
      c.fill()
    }
    const petals = (count: number, at: number, size: number, color: string) => {
      c.fillStyle = color
      for (let i = 0; i < count; i++) {
        c.save()
        c.translate(r, r)
        c.rotate((i / count) * Math.PI * 2)
        c.beginPath()
        c.ellipse(r * at, 0, r * size, r * size * 0.45, 0, 0, Math.PI * 2)
        c.fill()
        c.restore()
      }
    }
    ring(1, '#c99a5a')
    ring(0.965, '#1f4537')
    petals(40, 0.87, 0.055, '#d8b072')
    ring(0.775, '#c99a5a')
    ring(0.75, '#7d2c26')
    petals(20, 0.6, 0.11, '#1f4537')
    petals(20, 0.6, 0.06, '#e0bd84')
    ring(0.42, '#c99a5a')
    ring(0.4, '#1f4537')
    petals(12, 0.22, 0.14, '#b8743a')
    ring(0.1, '#e0bd84')
    c.globalAlpha = 0.09
    c.fillStyle = '#000'
    for (let y = 0; y < w; y += 5) c.fillRect(0, y, w, 2)
  })
}

export function paintingTexture() {
  return paint(900, 620, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.7)
    sky.addColorStop(0, '#5f8fa3')
    sky.addColorStop(1, '#f0c98d')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#fff0c4'
    c.beginPath()
    c.arc(w * 0.66, h * 0.42, 38, 0, 7)
    c.fill()
    const hills: [string, number, number, number][] = [
      ['#8ba39a', 0.55, 46, 1.6], ['#5f8272', 0.64, 40, 2.3], ['#3b6150', 0.75, 34, 1.2], ['#24443a', 0.88, 22, 2.8],
    ]
    for (const [color, base, amp, freq] of hills) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w; x += 6) {
        const t = x / w
        c.lineTo(x, h * base - Math.sin(t * freq * 5 + freq) * amp - Math.sin(t * freq * 13) * amp * 0.25)
      }
      c.lineTo(w, h)
      c.fill()
    }
  })
}

const FACE = 'Alegreya, Georgia, serif'

/** Splits text over at most `max` lines and finds the largest size at which it fits. */
function fit(c: CanvasRenderingContext2D, text: string, width: number, height: number, max: number, largest: number) {
  const words = text.split(' ')
  for (let size = largest; size > 12; size -= 2) {
    c.font = `700 ${size}px ${FACE}`
    const lines: string[] = ['']
    for (const word of words) {
      const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word
      if (c.measureText(next).width <= width) lines[lines.length - 1] = next
      else lines.push(word)
    }
    const fits = lines.every((l) => c.measureText(l).width <= width)
    if (fits && lines.length <= max && lines.length * size <= height) return { lines, size }
  }
  return { lines: [text], size: 12 }
}

const GILT = '#f6d998'

export function spineTexture(title: string, color: string, thickness: number, height: number) {
  return paint(thickness * 900, height * 900, (c, w, h) => {
    c.fillStyle = color
    c.fillRect(0, 0, w, h)
    c.fillStyle = GILT
    for (const y of [0.06, 0.085, 0.9, 0.925]) c.fillRect(0, h * y, w, y === 0.085 || y === 0.9 ? 2 : 5)
    c.save()
    c.translate(w / 2, h * 0.49)
    c.rotate(Math.PI / 2)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const { lines, size } = fit(c, title, h * 0.72, w * 0.78, 2, 92)
    lines.forEach((line, i) => c.fillText(line, 0, (i - (lines.length - 1) / 2) * size * 0.95 + size * 0.04))
    c.restore()
  })
}

export function coverTexture(topic: Topic, color: string) {
  return paint(640, 1160, (c, w, h) => {
    c.fillStyle = color
    c.fillRect(0, 0, w, h)
    c.strokeStyle = GILT
    c.lineWidth = 7
    c.strokeRect(38, 38, w - 76, h - 76)
    c.lineWidth = 2
    c.strokeRect(54, 54, w - 108, h - 108)
    c.fillStyle = GILT
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const { lines, size } = fit(c, topic.title, w - 170, h * 0.5, 5, 118)
    lines.forEach((line, i) => c.fillText(line, w / 2, h * 0.42 + (i - (lines.length - 1) / 2) * size))
    c.translate(w / 2, h * 0.8)
    c.rotate(Math.PI / 4)
    c.fillRect(-16, -16, 32, 32)
  })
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
