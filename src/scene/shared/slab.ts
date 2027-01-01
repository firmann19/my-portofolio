import { ExtrudeGeometry, MathUtils, Shape } from 'three'

export interface PanelSize {
  width: number
  height: number
  depth: number
}

export function createRoundedRect(width: number, height: number, radius: number) {
  const x = width / 2
  const y = height / 2
  const shape = new Shape()
  shape.moveTo(-x + radius, -y)
  shape.absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0, false)
  shape.absarc(x - radius, y - radius, radius, 0, Math.PI / 2, false)
  shape.absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI, false)
  shape.absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5, false)
  return shape
}

interface SlabSize extends PanelSize {
  corner: number
  bevel: number
}

/** Lempeng dengan sudut membulat dan tepi yang dihaluskan, berpusat di titik nol. */
export function createSlab({ width, height, depth, corner, bevel }: SlabSize) {
  const geometry = new ExtrudeGeometry(createRoundedRect(width - bevel * 2, height - bevel * 2, corner - bevel), {
    depth: depth - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  })
  geometry.translate(0, 0, bevel - depth / 2)

  // ExtrudeGeometry memberi normal per segitiga, sehingga sudutnya tampak patah-patah.
  const { position, normal } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(normal.getZ(i)) > 0.999) continue
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const dx = x - MathUtils.clamp(x, corner - width / 2, width / 2 - corner)
    const dy = y - MathUtils.clamp(y, corner - height / 2, height / 2 - corner)
    const length = Math.hypot(dx, dy) || 1
    const rise = MathUtils.clamp((Math.abs(z) - (depth / 2 - bevel)) / bevel, 0, 1)
    const outward = Math.sqrt(1 - rise * rise)
    normal.setXYZ(i, (dx / length) * outward, (dy / length) * outward, Math.sign(z) * rise)
  }
  return geometry
}
