import { BufferGeometry, Mesh, SRGBColorSpace, RepeatWrapping, TextureLoader, type Texture } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const bookLightUrl = new URL('../assets/room/book_light.webp', import.meta.url).href
const daylightUrl = new URL('../assets/room/daylight.webp', import.meta.url).href
const fabricUrl = new URL('../assets/room/fabric.webp', import.meta.url).href
const firelightUrl = new URL('../assets/room/firelight.webp', import.meta.url).href
const floorUrl = new URL('../assets/room/floor.webp', import.meta.url).href
const logEndUrl = new URL('../assets/room/log_end.webp', import.meta.url).href
const modelUrl = new URL('../assets/room/room.glb', import.meta.url).href
const paintingUrl = new URL('../assets/room/painting.webp', import.meta.url).href
const rugUrl = new URL('../assets/room/rug.webp', import.meta.url).href
const stoneUrl = new URL('../assets/room/stone.webp', import.meta.url).href
const woodUrl = new URL('../assets/room/wood.webp', import.meta.url).href

export interface RoomAssets {
  /** Parts of the room by surface, such as wood or stone. */
  parts: Record<string, BufferGeometry>
  pictures: Record<string, Texture>
  daylight: Texture
  bookLight: Texture
  firelight: Texture
}

export let assets: RoomAssets

async function picture(url: string) {
  const texture = await new TextureLoader().loadAsync(url)
  // The model's coordinates count from the top of the picture.
  texture.flipY = false
  return texture
}

async function surface(url: string) {
  const texture = await picture(url)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}

/** Has to finish before the scene is drawn, because the scene reads `assets` directly. */
export async function loadAssets() {
  const [model, daylight, firelight, bookLight, wood, floor, stone, fabric, logEnd, rug, painting] = await Promise.all([
    fetch(modelUrl).then((r) => r.arrayBuffer()).then((data) => new GLTFLoader().parseAsync(data, '')),
    picture(daylightUrl), picture(firelightUrl), picture(bookLightUrl),
    ...[woodUrl, floorUrl, stoneUrl, fabricUrl, logEndUrl, rugUrl, paintingUrl].map(surface),
  ])
  const parts: RoomAssets['parts'] = {}
  model.scene.traverse((o) => {
    if (o instanceof Mesh) parts[o.name] = o.geometry
  })
  assets = { parts, daylight, firelight, bookLight, pictures: { wood, floor, stone, fabric, log_end: logEnd, rug, painting } }
}
