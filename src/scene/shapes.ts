import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, PlaneGeometry, Shape } from 'three'

/** Two boards and a spine, open at the back for the pages. `bulge` rounds the spine. */
function shell(bulge: number) {
  const outline = new Shape()
  outline.moveTo(-0.5, -0.5)
  outline.lineTo(-0.42, -0.5)
  outline.lineTo(-0.42, 0.36)
  outline.lineTo(0.42, 0.36)
  outline.lineTo(0.42, -0.5)
  outline.lineTo(0.5, -0.5)
  outline.lineTo(0.5, 0.4)
  outline.quadraticCurveTo(0, 0.4 + bulge * 2, -0.5, 0.4)
  outline.closePath()
  const geometry = new ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false, curveSegments: bulge ? 8 : 1 })
  geometry.rotateX(Math.PI / 2)
  geometry.translate(0, 0.5, 0)
  return geometry
}

function curvedLabel() {
  const label = new PlaneGeometry(1, 1, 10, 1)
  const at = label.attributes.position
  for (let i = 0; i < at.count; i++) {
    const t = at.getX(i) + 0.5
    at.setZ(i, 0.403 + 0.4 * t * (1 - t))
  }
  label.computeVertexNormals()
  return label
}

const disc = new CylinderGeometry(0.47, 0.47, 1, 48)
disc.rotateZ(Math.PI / 2)

/** Parts of size 1, stretched to each thing on a shelf. The spine faces +z and the front cover +x. */
export const shapes = { book: shell(0.1), binder: shell(0), box: new BoxGeometry(1, 1, 1), plane: new PlaneGeometry(1, 1), curvedLabel: curvedLabel(), disc }
