import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Matrix4, ShaderMaterial, SpriteMaterial, Vector2, type Texture } from 'three'
import light from '../assets/room/light.json'
import { assets } from './assets'
import { BOOK_FRONT, FIRE, RACK, RACK_SLOTS, ROOM, shelfFloor, WINDOW } from './layout'
import { glowTexture } from './textures'

/**
 * The room's light was calculated ahead of time by scripts/build_room.py, bounces and soft
 * shadows included. These materials look it up, so the scene needs no live lights at all.
 */

/** Shared by every material, so one change makes the whole room flicker. */
export const fireStrength = { value: 1 }

const readLight = `
  uniform float fireStrength;
  // The light images hold square roots, which keeps dark corners smooth.
  vec3 mixLight(vec3 day, float fire) {
    return (day * day + fire * fire * vec3(1., .42, .13) * fireStrength) * ${light.range.toFixed(1)};
  }`

const n = (x: number) => x.toFixed(3)

/** `polish` adds the window's and the fire's reflection, for the floor. */
export function litMaterial(picture?: Texture, polish = false) {
  return new ShaderMaterial({
    uniforms: { fireStrength, daylight: { value: assets.daylight }, firelight: { value: assets.firelight }, picture: { value: picture ?? null } },
    defines: { ...(picture && { PICTURE: '' }), ...(polish && { POLISH: '' }) },
    vertexColors: true,
    side: DoubleSide,
    vertexShader: `
      attribute vec2 uv1;
      varying vec2 vPicture, vLight; varying vec3 vTint, vPlace;
      void main() {
        vPicture = uv; vLight = uv1; vTint = color.rgb;
        vPlace = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.);
      }`,
    fragmentShader: `
      ${readLight}
      uniform sampler2D picture, daylight, firelight;
      varying vec2 vPicture, vLight; varying vec3 vTint, vPlace;
      float band(float x, float from, float to, float soft) { return smoothstep(from - soft, from + soft, x) * (1. - smoothstep(to - soft, to + soft, x)); }
      void main() {
        vec3 surface = vTint;
        #ifdef PICTURE
          surface *= texture2D(picture, vPicture).rgb;
        #endif
        vec3 col = surface * mixLight(texture2D(daylight, vLight).rgb, texture2D(firelight, vLight).r);
        #ifdef POLISH
          vec3 ray = reflect(normalize(vPlace - cameraPosition), vec3(0., 1., 0.));
          float shine = .035 + .965 * pow(1. - ray.y, 5.);
          float far = (vPlace.x + ${n(ROOM.half)}) / max(.001, -ray.x);
          vec3 hit = vPlace + ray * far;
          float soft = .05 + far * .07;
          float pane = band(hit.y, ${n(WINDOW.bottom)}, ${n(WINDOW.top)}, soft) * band(hit.z, ${n(WINDOW.from)}, ${n(WINDOW.to)}, soft);
          float back = (vPlace.z + ${n(-FIRE.z)}) / max(.001, -ray.z);
          vec3 at = vPlace + ray * back - vec3(${n(FIRE.x)}, .75, ${n(FIRE.z)});
          float flame = exp(-dot(at.xy, at.xy) / (.12 + back * .1));
          col += shine * (.6 + surface) * (pane * vec3(4.6, 5.2, 5.9) + flame * vec3(7., 2.6, .6) * fireStrength);
        #endif
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

const inner = RACK.width - RACK.side * 2

/** Where a shelf's stored light is, and how to get from the room to that shelf. */
export function shelfLight(rackIndex: number, shelfIndex: number) {
  const slot = RACK_SLOTS[rackIndex]
  const toRoom = new Matrix4().makeRotationY(slot.rotation).setPosition(slot.position.x, shelfFloor(shelfIndex), slot.position.z)
  return { toShelf: toRoom.invert(), cell: new Vector2(rackIndex, shelfIndex), brightness: light.shelfBrightness[rackIndex][shelfIndex] }
}
export type ShelfLight = ReturnType<typeof shelfLight>

/** Light for things that change with the library: books, name plates and signs. */
export function bookMaterial({ toShelf, cell }: ShelfLight, color: string, picture?: Texture) {
  return new ShaderMaterial({
    uniforms: {
      fireStrength, bookLight: { value: assets.bookLight }, picture: { value: picture ?? null }, tint: { value: new Color(color) },
      toShelf: { value: toShelf }, cell: { value: cell },
    },
    defines: picture ? { PICTURE: '' } : {},
    vertexShader: `
      uniform mat4 toShelf; uniform vec3 tint;
      varying vec2 vPicture; varying vec3 vPlace, vFacing, vTint;
      void main() {
        mat4 world = modelMatrix; vTint = tint;
        #ifdef USE_INSTANCING
          world = modelMatrix * instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vTint *= instanceColor;
        #endif
        vPicture = uv;
        vec4 place = world * vec4(position, 1.);
        vPlace = (toShelf * place).xyz;
        // Books are stretched boxes, so the facing has to be un-stretched.
        vec3 stretch = vec3(dot(world[0].xyz, world[0].xyz), dot(world[1].xyz, world[1].xyz), dot(world[2].xyz, world[2].xyz));
        vFacing = mat3(toShelf) * mat3(world) * (normal / stretch);
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: `
      ${readLight}
      uniform sampler2D picture, bookLight; uniform vec2 cell;
      varying vec2 vPicture; varying vec3 vPlace, vFacing, vTint;
      void main() {
        vec3 surface = vTint;
        #ifdef PICTURE
          surface *= texture2D(picture, vPicture).rgb;
        #endif
        vec3 facing = normalize(vFacing);
        vec2 at = cell + clamp(vec2(vPlace.x / ${n(inner)} + .5, 1. - vPlace.y / .6), .03, .97);
        at /= vec2(${n(ROOM.racks.length)}, 6.);
        vec3 light = mixLight(texture2D(bookLight, at).rgb, texture2D(bookLight, at + vec2(0., .5)).r);
        // Less light reaches the sides of a book, and less again further back between its neighbours.
        light *= .38 + .62 * pow(max(0., facing.z), 1.6) + .3 * max(0., facing.y);
        light *= mix(.22, 1., exp(-max(0., ${n(BOOK_FRONT - 0.03)} - vPlace.z) * 9.));
        // A book taken off the shelf comes into even light near the reader.
        float taken = smoothstep(.1, .6, vPlace.z - ${n(BOOK_FRONT)});
        light = mix(light, vec3(.62, .6, .56) * (.7 + .3 * facing.z), taken);
        gl_FragColor = vec4(surface * light, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

let glow: CanvasTexture
export function glowMaterial(color: string, opacity: number) {
  glow ??= glowTexture()
  return new SpriteMaterial({ map: glow, color, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false })
}
