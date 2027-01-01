import { MathUtils, Vector3 } from 'three'
import { SWATCH } from './material'
import { block, TURN } from './parts'
import { profile, ringPoint, type Sculptor } from './sculpt'
import { neckWeights, only, SIDES, smooth } from './weights'

const { lerp } = MathUtils
const FLAT = new Vector3()

const HELMET_TOP = 1.612
const HELMET_BOTTOM = 1.075
const HELMET_WIDEST = 1.352

/** Penampang helm: bulat di atas, lalu tetap lebar sampai masuk ke cincin leher. */
function helmetSize(y: number) {
  const reach = y > HELMET_WIDEST ? HELMET_TOP - HELMET_WIDEST : 0.34
  return Math.max(1 - (Math.abs(y - HELMET_WIDEST) / reach) ** 2.2, 0) ** (1 / 2.2)
}

function helmetPoint(angle: number, y: number, lift: number, target: Vector3) {
  const size = helmetSize(y)
  const { x, z } = ringPoint(angle, 0.246 * size + lift, 0.255 * size + lift, 0.26 * size + lift, 2)
  target.set(x, y, z)
}

/** Pangkat yang menyimpan tandanya: makin kecil, makin persegi tepinya. */
const square = (value: number, power: number) => Math.sign(value) * Math.abs(value) ** power

const VISOR_Y = 1.362
/** Tepi kaca: lebar sampai ke samping, dan sedikit menyempit ke dagu. */
function visorEdge(t: number): [angle: number, y: number] {
  const rise = square(Math.sin(t), 0.84)
  return [square(Math.cos(t), 0.66) * (1.16 + 0.12 * Math.min(rise, 0)), VISOR_Y + rise * (rise > 0 ? 0.15 : 0.178)]
}

/** Helm Arka. Kaca lebarnya adalah wajahnya: pantulan dan kedua matanya digambar oleh material.ts. */
export function addHelmet(sculptor: Sculptor) {
  const weigh = only('head')
  const middle = (HELMET_TOP + HELMET_BOTTOM) / 2
  const reach = (HELMET_TOP - HELMET_BOTTOM) / 2
  sculptor.grid(
    (u, v, target) => {
      // Baris-baris terakhir menutup dasarnya di dalam cincin leher.
      const around = Math.min(v / 0.92, 1)
      helmetPoint(u * TURN, middle + reach * Math.cos(around * Math.PI), 0, target)
      if (v > 0.92) target.multiply(FLAT.setScalar((1 - v) / 0.08).setY(1))
    },
    { columns: 48, rows: 32, swatch: SWATCH.shell, weigh, closed: true, open: ({ y }) => 0.45 + 0.55 * smooth(1.12, 1.24, y) },
  )
  // Baris pertama kacanya sangat rapat, jadi pantulannya tidak berkerut di pusat.
  sculptor.grid(
    (u, v, target) => {
      const [angle, y] = visorEdge(u * TURN)
      const share = v ** 1.7
      helmetPoint(angle * share, VISOR_Y + (y - VISOR_Y) * share, 0.007 + 0.016 * (1 - share * share), target)
    },
    { columns: 56, rows: 16, swatch: SWATCH.visor, weigh, closed: true },
  )
  // Bingkai kaca: karet gelap yang tebal, lalu garis logam tipis di luarnya.
  const frame = (grow: number, lift: number) => (t: number, target: Vector3) => {
    const [angle, y] = visorEdge(t * TURN)
    const rise = (y - VISOR_Y) / 0.155
    helmetPoint(angle * (1 + grow * 0.75), y + rise * grow * 0.155, lift, target)
  }
  sculptor.tube(frame(0.02, 0.005), { radius: 0.0155, segments: 72, sides: 7, swatch: SWATCH.joint, weigh, closed: true })
  sculptor.tube(frame(0.115, 0.0015), { radius: 0.0035, segments: 72, sides: 5, swatch: SWATCH.metal, weigh, closed: true })

  // Kampuh dari bingkai lewat ubun-ubun ke tengkuk.
  sculptor.tube(
    (t, target) => {
      if (t < 0.25) helmetPoint(0, lerp(1.535, HELMET_TOP, Math.sin(t * TURN)), 0.0005, target)
      else helmetPoint(Math.PI, lerp(HELMET_TOP, 1.15, 1 - Math.cos(((t - 0.25) / 0.75) * (Math.PI / 2))), 0.0005, target)
    },
    { radius: 0.0032, segments: 48, sides: 5, swatch: SWATCH.joint, weigh },
  )
  // Pelindung matahari yang terangkat, seperti alis tebal di atas kaca.
  sculptor.grid(
    (u, v, target) => {
      const t = lerp(0.045, 0.955, 1 - u) * Math.PI
      const [angle, y] = visorEdge(t)
      const ends = Math.sin(((t / Math.PI - 0.045) / 0.91) * Math.PI) ** 0.35
      const grow = lerp(0.1, 0.12 + 0.3 * ends, v)
      const edge = Math.sqrt(Math.max(1 - (v * 2 - 1) ** 8, 0))
      helmetPoint(angle * (1 + grow * 0.35), y + ((y - VISOR_Y) / 0.155) * grow * 0.155, 0.024 * edge * ends - 0.003, target)
    },
    { columns: 44, rows: 8, swatch: SWATCH.panel, weigh, flip: true },
  )
  for (const side of SIDES) {
    addHub(sculptor, side)
    // Lampu kerja di kedua sisi, menghadap ke depan.
    block(sculptor, { at: [side * 0.243, 1.462, 0.045], half: [0.036, 0.04, 0.066], turn: side * 0.12, swatch: SWATCH.joint, weigh, square: 4 })
    block(sculptor, { at: [side * 0.251, 1.462, 0.106], half: [0.026, 0.029, 0.01], turn: side * 0.12, swatch: SWATCH.glow, weigh, square: 3, columns: 18 })
  }
  // Kamera kecil di atas lampu kanannya.
  block(sculptor, { at: [-0.212, 1.53, 0.055], half: [0.022, 0.02, 0.036], swatch: SWATCH.panel, weigh, columns: 18 })
  block(sculptor, { at: [-0.212, 1.53, 0.09], half: [0.012, 0.012, 0.008], swatch: SWATCH.rubber, weigh, square: 2, columns: 14 })
}

/** Modul suara kecil di sisi helm: cakram gelap dengan cincin tembaga. */
function addHub(sculptor: Sculptor, side: number) {
  const weigh = only('head')
  const at = { angle: 1.74, y: 1.33 }
  const disc = (radius: number, angle: number, lift: number, target: Vector3) =>
    helmetPoint(side * (at.angle + (Math.sin(angle) * radius) / 0.245), at.y + Math.cos(angle) * radius, lift, target)
  sculptor.grid(
    (u, v, target) => disc(0.062 * Math.sin((v * Math.PI) / 2), side * u * TURN, 0.024 * Math.sqrt(Math.max(1 - v ** 10, 0)) - 0.001, target),
    { columns: 28, rows: 10, swatch: SWATCH.joint, weigh, closed: true, flip: true },
  )
  sculptor.tube((t, target) => disc(0.038, t * TURN, 0.0242, target), { radius: 0.0034, segments: 28, sides: 5, swatch: SWATCH.accent, weigh, closed: true })
}

/** Leher lentur di dalam cincin, lalu cincin logam tempat helm terkunci ke baju. */
export function addNeckRing(sculptor: Sculptor) {
  sculptor.grid(
    (u, v, target) => {
      const y = lerp(1.1, 1.03, v)
      const radius = 0.168 + 0.02 * v + 0.004 * Math.sin(v * Math.PI * 8)
      target.set(Math.sin(u * TURN) * radius, y, Math.cos(u * TURN) * radius - 0.002)
    },
    { columns: 28, rows: 10, swatch: SWATCH.rubber, weigh: neckWeights(1.09, 1.15, 1.04, 1.1), closed: true, open: () => 0.6 },
  )
  const chest = only('chest')
  const ring = profile([
    [0, 0.17, 1.075],
    [0.1, 0.206, 1.086],
    [0.2, 0.226, 1.112],
    [0.35, 0.246, 1.116],
    [0.55, 0.262, 1.094],
    [0.8, 0.262, 1.044],
    [0.93, 0.244, 1.014],
    [1, 0.2, 1.01],
  ])
  sculptor.grid(
    (u, v, target) => {
      const [radius, y] = ring(v)
      const angle = u * TURN
      // Cincinnya sedikit turun di depan, mengikuti tulang selangka.
      target.set(Math.sin(angle) * radius, y - 0.012 * Math.cos(angle), Math.cos(angle) * radius * 0.98 - 0.002)
    },
    { columns: 48, rows: 12, swatch: SWATCH.joint, weigh: chest, closed: true },
  )
  sculptor.tube(
    (t, target) => {
      const angle = t * TURN
      target.set(Math.sin(angle) * 0.2625, 1.092 - 0.012 * Math.cos(angle), Math.cos(angle) * 0.2625 * 0.98 - 0.002)
    },
    { radius: 0.0046, segments: 60, sides: 6, swatch: SWATCH.accent, weigh: chest, closed: true },
  )
  // Pengunci helm di sekeliling cincin.
  for (const angle of [0, 0.95, -0.95, 1.9, -1.9, Math.PI]) {
    block(sculptor, {
      at: [Math.sin(angle) * 0.262, 1.058 - 0.012 * Math.cos(angle), Math.cos(angle) * 0.257],
      half: [0.03, 0.027, 0.014],
      turn: angle,
      swatch: SWATCH.metal,
      weigh: chest,
      columns: 14,
    })
  }
}
