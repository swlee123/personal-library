import { AdditiveBlending, MeshBasicMaterial, MeshStandardMaterial, type Texture } from 'three'
import { glowTexture, woodTexture } from './textures'

const boards = (texture: Texture, x: number, y: number) => {
  const t = texture.clone()
  t.repeat.set(x, y)
  return t
}

const plain = woodTexture(1, 3, 0)
const planks = woodTexture(8, 11)

export const wood = {
  rack: new MeshStandardMaterial({ map: plain, color: '#b98a5c', roughness: 0.62 }),
  rackInside: new MeshStandardMaterial({ map: plain, color: '#644628', roughness: 0.85 }),
  dark: new MeshStandardMaterial({ map: plain, color: '#7a5535', roughness: 0.6 }),
  floor: new MeshStandardMaterial({ map: boards(planks, 1.6, 2), color: '#b88b60', roughness: 0.5 }),
  wall: new MeshStandardMaterial({ map: boards(planks, 2.2, 1), color: '#a57c52', roughness: 0.8 }),
  ceiling: new MeshStandardMaterial({ map: boards(planks, 2, 2), color: '#866040', roughness: 0.9 }),
}

export const brass = new MeshStandardMaterial({ color: '#d9a24a', metalness: 0.85, roughness: 0.32 })
export const iron = new MeshStandardMaterial({ color: '#241f1c', metalness: 0.6, roughness: 0.55 })
export const paper = new MeshStandardMaterial({ color: '#efe3c8', roughness: 0.95 })

const glow = glowTexture()
export const glowMaterial = (color: string, opacity: number) =>
  new MeshBasicMaterial({ map: glow, color, opacity, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false })
