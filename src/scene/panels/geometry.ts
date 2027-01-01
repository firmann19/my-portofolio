import { PlaneGeometry, ShapeGeometry, type ExtrudeGeometry } from 'three'
import { createRoundedRect, createSlab, type PanelSize } from '../shared/slab'

const CORNER = 0.055
const BEVEL = 0.012
/** Lebar tepi logam yang terlihat mengelilingi kaca. */
const FRAME = 0.013

function createGlass({ width, height, depth }: PanelSize) {
  const geometry = new ShapeGeometry(createRoundedRect(width - FRAME * 2, height - FRAME * 2, CORNER - FRAME), 6)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5)
  }
  geometry.translate(0, 0, depth / 2 + 0.002)
  return geometry
}

export interface PanelGeometry {
  frame: ExtrudeGeometry
  glass: ShapeGeometry
  /** Bidang untuk nama dan tanda kelompok. */
  print: PlaneGeometry
}

/** Satu bentuk untuk semua panel. */
export function createPanelGeometry(size: PanelSize): PanelGeometry {
  const print = new PlaneGeometry(size.width, size.height)
  print.translate(0, 0, size.depth / 2 + 0.005)
  return { frame: createSlab({ ...size, corner: CORNER, bevel: BEVEL }), glass: createGlass(size), print }
}
