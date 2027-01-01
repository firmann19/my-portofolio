import { BufferAttribute, BufferGeometry, Sphere, Vector3, type Bone } from 'three'

export type Weights = [bone: string, weight: number][]
export type Weigh = (point: Vector3) => Weights
/** Menulis titik permukaan untuk u dan v antara 0 dan 1. */
export type Surface = (u: number, v: number, target: Vector3) => void

interface GridOptions {
  columns: number
  rows: number
  swatch: number
  weigh: Weigh
  /** Kolom terakhir bertemu kolom pertama. */
  closed?: boolean
  /** Membalik sisi luar, misalnya untuk lapisan dalam. */
  flip?: boolean
  /** Seberapa terbuka titik ini terhadap cahaya sekitar: 0 tertutup rapat, 1 terbuka. */
  open?: (point: Vector3, u: number, v: number) => number
}

const left = new Vector3()
const right = new Vector3()
const up = new Vector3()
const down = new Vector3()

/**
 * Mengumpulkan semua bentuk Arka ke dalam satu geometri berkerangka, jadi seluruh badannya
 * digambar sekali saja. Warna dan sifat bahan dipilih lewat nomor swatch per titik.
 */
export class Sculptor {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly swatches: number[] = []
  private readonly shades: number[] = []
  private readonly skinIndices: number[] = []
  private readonly skinWeights: number[] = []
  private readonly indices: number[] = []
  private readonly boneIndex: Map<string, number>

  constructor(bones: Bone[]) {
    this.boneIndex = new Map(bones.map((bone, index) => [bone.name, index]))
  }

  grid(surface: Surface, { columns, rows, swatch, weigh, closed = false, flip = false, open }: GridOptions) {
    const start = this.positions.length / 3
    const stride = columns + 1
    const points: Vector3[] = []
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const point = new Vector3()
        surface(column / columns, row / rows, point)
        points.push(point)
      }
    }
    const at = (row: number, column: number) => points[row * stride + column]
    const normal = new Vector3()
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const point = at(row, column)
        const before = column > 0 ? column - 1 : closed ? columns - 1 : 0
        const after = column < columns ? column + 1 : closed ? 1 : columns
        normal.set(0, 0, 0)
        // Di kutub tetangga kirinya berimpit; normalnya diambil dari baris di sebelahnya.
        for (const shift of [0, 1, -1]) {
          const near = Math.min(Math.max(row + shift, 0), rows)
          right.copy(at(near, after))
          left.copy(at(near, before))
          up.copy(at(Math.max(near - 1, 0), column))
          down.copy(at(Math.min(near + 1, rows), column))
          normal.crossVectors(right.sub(left), up.sub(down))
          if (normal.lengthSq() > 1e-14) break
        }
        normal.normalize()
        if (flip) normal.negate()
        this.vertex(point, normal, swatch, weigh(point))
        this.shades.push(open ? open(point, column / columns, row / rows) : 1)
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = start + row * stride + column
        const b = a + stride
        if (flip) this.indices.push(a, a + 1, b, b, a + 1, b + 1)
        else this.indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }

  /** Pipa tipis mengikuti sebuah jalur; dipakai untuk pelipit, kampuh, dan jalur sirkuit. */
  tube(
    path: (t: number, target: Vector3) => void,
    { radius, segments, sides = 6, swatch, weigh, closed = false, open }: {
      radius: number | ((t: number) => number)
      segments: number
      sides?: number
      swatch: number
      weigh: Weigh
      closed?: boolean
      open?: GridOptions['open']
    },
  ) {
    const center = new Vector3()
    const ahead = new Vector3()
    const tangent = new Vector3()
    const side = new Vector3()
    const across = new Vector3()
    const reference = new Vector3(0.13, 0.31, 0.94).normalize()
    const radiusAt = typeof radius === 'number' ? () => radius : radius
    const step = 0.5 / segments
    this.grid(
      (u, v, target) => {
        path(v, center)
        path(closed ? (v + step) % 1 : Math.min(v + step, 1), ahead)
        path(closed ? (v - step + 1) % 1 : Math.max(v - step, 0), tangent)
        tangent.subVectors(ahead, tangent).normalize()
        side.crossVectors(tangent, reference).normalize()
        across.crossVectors(side, tangent)
        const angle = u * Math.PI * 2
        const reach = radiusAt(v)
        target.copy(center).addScaledVector(side, Math.cos(angle) * reach).addScaledVector(across, Math.sin(angle) * reach)
      },
      { columns: sides, rows: segments, swatch, weigh, closed: true, open },
    )
  }

  finish() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute('swatch', new BufferAttribute(new Float32Array(this.swatches), 1))
    geometry.setAttribute('shade', new BufferAttribute(new Float32Array(this.shades), 1))
    geometry.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(this.skinIndices), 4))
    geometry.setAttribute('skinWeight', new BufferAttribute(new Float32Array(this.skinWeights), 4))
    geometry.setIndex(this.indices)
    geometry.boundingSphere = new Sphere(new Vector3(), 2)
    return geometry
  }

  private vertex(point: Vector3, normal: Vector3, swatch: number, weights: Weights) {
    this.positions.push(point.x, point.y, point.z)
    this.normals.push(normal.x, normal.y, normal.z)
    this.swatches.push(swatch)
    const kept = weights.filter(([, weight]) => weight > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4)
    const total = kept.reduce((sum, [, weight]) => sum + weight, 0) || 1
    for (let i = 0; i < 4; i++) {
      const entry = kept[i]
      const index = entry ? this.boneIndex.get(entry[0]) : 0
      if (index === undefined) throw new Error(`Tulang tidak ditemukan: ${entry?.[0]}`)
      this.skinIndices.push(index)
      this.skinWeights.push(entry ? entry[1] / total : 0)
    }
  }
}

/** Kurva halus lewat baris-baris tabel [kunci, ...nilai] yang kuncinya berurutan naik. */
export function profile<const Row extends readonly number[]>(rows: readonly Row[]) {
  const size = rows[0].length - 1
  return (key: number): number[] => {
    let i = 0
    while (i < rows.length - 2 && key > rows[i + 1][0]) i++
    const a = rows[i]
    const b = rows[i + 1]
    const span = b[0] - a[0]
    const t = Math.min(Math.max((key - a[0]) / span, 0), 1)
    const before = rows[Math.max(i - 1, 0)]
    const after = rows[Math.min(i + 2, rows.length - 1)]
    const result: number[] = []
    for (let k = 1; k <= size; k++) {
      // Kemiringan dibatasi supaya kurvanya tidak menonjol melewati titik-titik tabel.
      const slope = (b[k] - a[k]) / span
      const enter = i > 0 ? limited((a[k] - before[k]) / (a[0] - before[0]), slope) : slope
      const leave = i + 2 < rows.length ? limited(slope, (after[k] - b[k]) / (after[0] - b[0])) : slope
      const t2 = t * t
      const t3 = t2 * t
      result.push(
        (2 * t3 - 3 * t2 + 1) * a[k] +
          (t3 - 2 * t2 + t) * span * enter +
          (3 * t2 - 2 * t3) * b[k] +
          (t3 - t2) * span * leave,
      )
    }
    return result
  }
}

/** Bobot B-spline kubik untuk empat titik kendali berurutan. */
function splineWeights(t: number) {
  const s = 1 - t
  return [(s * s * s) / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * s * s * s - 6 * s * s + 4) / 6, (t * t * t) / 6]
}

export type Point = readonly [x: number, y: number, z: number]

/** Kurva halus yang ditarik titik-titik kendali; hanya ujungnya yang tepat disentuh. */
export function curve(points: readonly Point[]) {
  const last = points.length - 1
  /** Titik di luar ujung dicerminkan supaya kurvanya berhenti tepat di titik terakhir. */
  const at = (index: number, axis: number) => {
    if (index < 0) return 2 * points[0][axis] - points[1][axis]
    if (index > last) return 2 * points[last][axis] - points[last - 1][axis]
    return points[index][axis]
  }
  return (t: number): [number, number, number] => {
    const place = Math.min(Math.max(t, 0), 1) * last
    const start = Math.min(Math.floor(place), last - 1)
    const weights = splineWeights(place - start)
    const result: [number, number, number] = [0, 0, 0]
    for (let axis = 0; axis < 3; axis++) {
      for (let i = 0; i < 4; i++) result[axis] += weights[i] * at(start - 1 + i, axis)
    }
    return result
  }
}

function limited(p: number, q: number) {
  if (p * q <= 0) return 0
  return (2 * p * q) / (p + q)
}

const bend = (value: number, power: number) => Math.sign(value) * Math.abs(value) ** power

/** Titik di elips yang agak kotak. angle dihitung dari +z ke arah +x. */
export function ringPoint(angle: number, width: number, front: number, back: number, squareness: number) {
  const power = 2 / squareness
  const z = Math.cos(angle)
  return { x: bend(Math.sin(angle), power) * width, z: bend(z, power) * (z > 0 ? front : back) }
}
