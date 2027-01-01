import { Euler, MathUtils, Vector3 } from 'three'
import { skills, type SkillLayer } from '@/data/portfolio'
import { CAMERA_DISTANCE } from '../shared/camera'

/** Dek dari atas ke bawah. */
export const STACK_LAYERS: readonly SkillLayer[] = ['frontend', 'backend', 'database']

const TILE_HEIGHT = 0.42
const GAP_X = 0.08
const MARGIN = 0.13
/**
 * Tebal lempeng dek, lempeng cahaya di bawah kaca ubin, dan celah tempat ubin melayang di atas deknya.
 * Satuannya: lebar satu ubin.
 */
export const DECK_THICKNESS = 0.15
export const TILE_BODY = 0.035
export const TILE_FLOAT = 0.075
/** Titik tengah panel, dihitung dari tengah lempeng deknya. */
export const TILE_REST = DECK_THICKNESS / 2 + TILE_FLOAT + TILE_BODY + 0.025
const TILE_TOP = TILE_REST + 0.03

interface TileSlot {
  deck: number
  x: number
  y: number
}

/** Susunan ubin di tiap dek: jumlah kolom, dan jarak antar barisnya. */
export interface StackShape {
  columns: number
  rowGap: number
}

/** Ukuran dek dan letak ubin. Sama untuk semua layar dengan bentuk yang sama. */
export interface StackPlan {
  width: number
  height: number
  slots: TileSlot[]
  /** Kursi kosong pertama di baris belakang tiap dek, kalau ada. */
  spare: (Omit<TileSlot, 'deck'> | null)[]
}

export function createStackPlan({ columns, rowGap }: StackShape): StackPlan {
  const groups = STACK_LAYERS.map((layer) => skills.flatMap((skill, index) => (skill.layer === layer ? [index] : [])))
  const rows = Math.max(...groups.map((group) => Math.ceil(group.length / columns)))
  const width = columns + (columns - 1) * GAP_X + MARGIN * 2
  const height = rows * TILE_HEIGHT + (rows - 1) * rowGap + MARGIN * 2
  const seatAt = (column: number, rowFromFront: number) => ({
    x: (column - (columns - 1) / 2) * (1 + GAP_X),
    y: -height / 2 + MARGIN + TILE_HEIGHT / 2 + rowFromFront * (TILE_HEIGHT + rowGap),
  })
  const slots: TileSlot[] = []
  const spare = groups.map((group, deck) => {
    // Baris yang tidak penuh ada di belakang; baris depan tidak pernah tertutup dek di atasnya.
    const missing = (columns - (group.length % columns)) % columns
    const rowCount = Math.ceil(group.length / columns)
    group.forEach((skill, order) => {
      const seat = order < columns - missing ? order : order + missing
      slots[skill] = { deck, ...seatAt(seat % columns, rowCount - 1 - Math.floor(seat / columns)) }
    })
    return missing > 0 ? seatAt(columns - missing, rowCount - 1) : null
  })
  return { width, height, slots, spare }
}

interface DeckPose {
  /** Geseran searah permukaan dek, seperti laci; negatif berarti maju ke pengunjung. */
  slide: number
  /** Ketinggian, searah garis tegak lurus dek. */
  rise: number
  scale: number
}

/** Susunan ketiga dek untuk satu keadaan. */
interface StackPose {
  x: number
  y: number
  unit: number
  decks: readonly DeckPose[]
}

export interface StackLayout {
  plan: StackPlan
  /** Seberapa rebah deknya: 0 menghadap kamera, setengah pi terlihat dari samping. */
  tilt: number
  yaw: number
  z: number
  /** Satu kesatuan yang rapat, dan satu susunan terbuka per lapisan. */
  poses: Record<'closed' | SkillLayer, StackPose>
}

interface StackBox {
  left: number
  right: number
  top: number
  bottom: number
}

const point = new Vector3()
const rotation = new Euler()

interface Angle {
  tilt: number
  yaw: number
  z: number
}

/** Letak satu titik dek di layar, termasuk perspektif. Berlaku sampai panggilan berikutnya. */
function project(pose: StackPose, { slide, rise, scale }: DeckPose, { tilt, yaw, z }: Angle, x: number, y: number, height: number) {
  point.set(x * scale, y * scale + slide, height * scale + rise)
  point.multiplyScalar(pose.unit).applyEuler(rotation.set(-tilt, 0, yaw))
  point.x += pose.x
  point.y += pose.y
  return point.multiplyScalar(CAMERA_DISTANCE / (CAMERA_DISTANCE - z - point.z))
}

/** Tepi stack yang terlihat di layar. */
function boundsOf(plan: StackPlan, pose: StackPose, angle: Angle): StackBox {
  const box = { left: Infinity, right: -Infinity, top: -Infinity, bottom: Infinity }
  for (const deck of pose.decks) {
    for (let i = 0; i < 8; i++) {
      const height = i >> 2 ? TILE_TOP : -DECK_THICKNESS / 2
      const { x, y } = project(pose, deck, angle, ((i & 1) - 0.5) * plan.width, (((i >> 1) & 1) - 0.5) * plan.height, height)
      box.left = Math.min(box.left, x)
      box.right = Math.max(box.right, x)
      box.top = Math.max(box.top, y)
      box.bottom = Math.min(box.bottom, y)
    }
  }
  return box
}

/**
 * Jarak terkecil di layar antara ubin sebuah dek dan tepi depan dek di atasnya, dalam lebar satu ubin.
 * Negatif berarti ada ubin yang tertutup. Karena stack-nya menoleh, tepi itu miring, jadi tiap ubin diperiksa sendiri.
 */
function clearanceOf(plan: StackPlan, pose: StackPose, angle: Angle, index: number) {
  const above = pose.decks[index - 1]
  const left = project(pose, above, angle, -plan.width / 2, -plan.height / 2, -DECK_THICKNESS / 2).clone()
  const right = project(pose, above, angle, plan.width / 2, -plan.height / 2, -DECK_THICKNESS / 2).clone()
  let clearance = Infinity
  for (const slot of plan.slots) {
    if (slot.deck !== index) continue
    for (const side of [-0.5, 0.5]) {
      const { x, y } = project(pose, pose.decks[index], angle, slot.x + side, slot.y + TILE_HEIGHT / 2, TILE_TOP)
      const along = MathUtils.clamp((x - left.x) / (right.x - left.x), 0, 1)
      clearance = Math.min(clearance, MathUtils.lerp(left.y, right.y, along) - y)
    }
  }
  return clearance / pose.unit
}

/** Jarak di layar antara ubin dan dek di atasnya, untuk dek yang tidak dibaca dan yang dibaca. */
const CLEARANCE = { rest: 0.07, read: 0.2 }
/** Celah antar dek saat stack rapat. */
const CLOSED_GAP = 0.05
const SIZE_SPREAD = 1.14
const STEP_BACK = { slide: 0.12, scale: 0.94 }
const STEP_FORWARD = { slide: -0.1, scale: 1.05 }

/** Dek yang saling bertumpuk rapat; `focus` sudah maju dan sedikit lebih besar. */
function pileDecks(focus: number | null): DeckPose[] {
  let bottom = 0
  return STACK_LAYERS.map((_, index) => {
    const step = focus === null ? { slide: 0, scale: 1 } : index === focus ? STEP_FORWARD : STEP_BACK
    const rise = index === 0 ? 0 : bottom - CLOSED_GAP - TILE_TOP * step.scale
    bottom = rise - (DECK_THICKNESS / 2) * step.scale
    return { ...step, rise }
  })
}

interface StackOptions extends Angle {
  shape: StackShape
}

/** Ukuran dan tempat stack untuk setiap keadaan, supaya semuanya pas di dalam `frame`. */
export function createStackLayout(frame: StackBox, { shape, ...angle }: StackOptions): StackLayout {
  const plan = createStackPlan(shape)

  const fit = (decks: readonly DeckPose[], limit: number): StackPose => {
    const pose = { x: 0, y: 0, unit: 1, decks }
    for (let round = 0; round < 6; round++) {
      const box = boundsOf(plan, pose, angle)
      const room = Math.min((frame.right - frame.left) / (box.right - box.left), (frame.top - frame.bottom) / (box.top - box.bottom))
      pose.unit = Math.min(pose.unit * room, limit)
      const next = boundsOf(plan, pose, angle)
      pose.x += (frame.left + frame.right - next.left - next.right) / 2
      pose.y += (frame.top + frame.bottom - next.top - next.bottom) / 2
    }
    return pose
  }

  /** Turunkan dek bawah sampai semua ubinnya terlihat. Perspektif ikut ukuran stack, jadi dicari bertahap. */
  const open = (focus: number, limit: number) => {
    let pose = fit(pileDecks(focus), limit)
    for (let round = 0; round < 5; round++) {
      const lack = STACK_LAYERS.map((_, index) => {
        if (index === 0) return 0
        return (index === focus ? CLEARANCE.read : CLEARANCE.rest) - clearanceOf(plan, pose, angle, index)
      })
      let drop = 0
      const decks = pose.decks.map((deck, index) => {
        // Kekurangan tiap dek diukur dari dek di atasnya, jadi penurunannya ikut terbawa ke bawah.
        drop += lack[index] / Math.sin(angle.tilt)
        return { ...deck, rise: deck.rise - drop }
      })
      pose = fit(decks, limit)
    }
    return pose
  }

  // Ukurannya hampir sama di semua keadaan, jadi yang terasa berubah hanya jaraknya.
  const unit = Math.min(...STACK_LAYERS.map((_, focus) => open(focus, Infinity).unit))
  const [frontend, backend, database] = STACK_LAYERS.map((_, focus) => open(focus, unit * SIZE_SPREAD))
  const closed = fit(pileDecks(null), unit * SIZE_SPREAD)
  return { plan, ...angle, poses: { closed, frontend, backend, database } }
}
