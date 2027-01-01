import { BufferAttribute, BufferGeometry, CapsuleGeometry, Color, Mesh, MeshStandardMaterial, TorusGeometry, Vector3, type Bone } from 'three'
import { STUDIO_PALETTES } from '@/config/studio'
import type { Theme } from '@/config/theme'
import { HIPS_Y } from '../model/skeleton'
import { drift } from './motion-math'

const SEGMENTS = 44
const SIDES = 7
const THICK = 0.0125
/** Kaitannya di sabuk, dalam ruang Arka pada sikap awal. */
const HOOK = new Vector3(-0.27, 0.19 - HIPS_Y, 0.17)
/** Panjang tali terhadap jarak lurusnya saat Arka diam. Sisanya melengkung longgar. */
const LENGTH = 1.18

/** Cincin klipnya, tempat ujung tali terikat, terhadap tepi jendela. */
const EYE = 0.13

const start = new Vector3()
const end = new Vector3()
const nearBelt = new Vector3()
const nearClip = new Vector3()
const place = new Vector3()
const along = new Vector3()
const aside = new Vector3()
const front = new Vector3()

interface TetherInput {
  /** Klip di tepi jendela, dalam ruang Arka. */
  clip: Vector3
  /** 0: masih di sabuk. 1: terpasang di klipnya. */
  reach: number
  /** Dorongan dan putaran badannya sekarang. */
  pull: number
  /** 1: utuh. 0: hilang bersama Arka yang terurai. */
  shown: number
  time: number
}

/** Tali tembaga dari sabuk Arka ke jendela proyek, dengan klip kecil di ujungnya. Satu geometri yang ditulis ulang tiap frame. */
export class Tether {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>
  private readonly positions: BufferAttribute
  private readonly normals: BufferAttribute
  private readonly colors: BufferAttribute
  /** Titik klip terhadap ujung talinya. */
  private readonly clip: Float32Array
  /** Jarak lurus dari sabuk ke klip saat talinya longgar. */
  private rest = 0

  constructor() {
    const jaw = new CapsuleGeometry(0.036, 0.085, 6, 14).translate(0.016, 0, 0).toNonIndexed()
    const ring = new TorusGeometry(0.036, 0.011, 7, 18).translate(0.086, 0, 0).toNonIndexed()
    const parts = [jaw, ring]
    const clipCount = parts.reduce((sum, { attributes }) => sum + attributes.position.count, 0)
    const ropeCount = (SEGMENTS + 1) * SIDES
    this.clip = new Float32Array(clipCount * 3)
    this.positions = new BufferAttribute(new Float32Array((ropeCount + clipCount) * 3), 3)
    this.normals = new BufferAttribute(new Float32Array((ropeCount + clipCount) * 3), 3)
    this.colors = new BufferAttribute(new Float32Array((ropeCount + clipCount) * 3), 3)
    const index: number[] = []
    for (let i = 0; i < SEGMENTS; i++) {
      for (let j = 0; j < SIDES; j++) {
        const [a, b] = [i * SIDES + j, i * SIDES + ((j + 1) % SIDES)]
        index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES)
      }
    }
    let at = 0
    for (const { attributes } of parts) {
      this.clip.set(attributes.position.array, at * 3)
      this.normals.array.set(attributes.normal.array, (ropeCount + at) * 3)
      for (let i = 0; i < attributes.position.count; i++) index.push(ropeCount + at + i)
      at += attributes.position.count
    }
    parts.forEach((part) => part.dispose())
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', this.positions)
    geometry.setAttribute('normal', this.normals)
    geometry.setAttribute('color', this.colors)
    geometry.setIndex(index)
    this.mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }))
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.raycast = () => {}
  }

  paint(theme: Theme) {
    const { accent, metal } = STUDIO_PALETTES[theme]
    // Setipis ini tembaganya tampak redup, jadi dinaikkan sedikit.
    const rope = new Color(accent).multiplyScalar(1.3)
    const clip = new Color(metal)
    const ropeCount = (SEGMENTS + 1) * SIDES
    for (let i = 0; i < this.colors.count; i++) (i < ropeCount ? rope : clip).toArray(this.colors.array, i * 3)
    this.colors.needsUpdate = true
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }

  /** `hips`: tulang panggul, yang matriks dunianya sudah dihitung pada frame ini. */
  update(hips: Bone, { clip, reach, pull, shown, time }: TetherInput) {
    const { mesh } = this
    mesh.visible = reach > 0.01 && shown > 0.02
    if (!mesh.visible) return
    mesh.parent!.worldToLocal(hips.localToWorld(start.copy(HOOK)))
    end.copy(clip)
    end.x += EYE
    end.lerp(start, 1 - reach)
    const straight = start.distanceTo(end)
    // Jarak diamnya mengikuti pelan, jadi hanya dorongan yang menegangkan talinya.
    this.rest = this.rest === 0 || reach < 1 ? straight : this.rest + (straight - this.rest) * 0.004
    const slack = Math.min(Math.max((this.rest * LENGTH - straight) / (this.rest * (LENGTH - 1)), 0.06), 1.1) * reach
    const sway = drift(time * 0.8, 11) * 0.05 + pull * 0.4
    nearBelt.copy(start).lerp(end, 0.36)
    nearClip.copy(start).lerp(end, 0.7)
    nearBelt.x += (-0.02 + sway) * slack
    nearBelt.y -= (0.42 + drift(time * 0.7, 3) * 0.05) * slack
    nearBelt.z += 0.12 * slack
    nearClip.x += (0.16 - sway * 0.6) * slack
    nearClip.y -= (0.26 + drift(time * 0.6, 8) * 0.06) * slack

    const { array } = this.positions
    const normals = this.normals.array
    let at = 0
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS
      const u = 1 - t
      place.copy(start).multiplyScalar(u * u * u).addScaledVector(nearBelt, 3 * u * u * t).addScaledVector(nearClip, 3 * u * t * t).addScaledVector(end, t * t * t)
      along.copy(nearBelt).sub(start).multiplyScalar(u * u).addScaledVector(front.copy(nearClip).sub(nearBelt), 2 * u * t).addScaledVector(front.copy(end).sub(nearClip), t * t).normalize()
      aside.set(along.y, -along.x, 0).normalize()
      front.crossVectors(aside, along)
      for (let j = 0; j < SIDES; j++) {
        const angle = (j / SIDES) * Math.PI * 2
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        for (let axis = 0; axis < 3; axis++) {
          const normal = aside.getComponent(axis) * c + front.getComponent(axis) * s
          normals[at] = normal
          array[at++] = place.getComponent(axis) + normal * THICK * shown
        }
      }
    }
    for (let i = 0; i < this.clip.length; i += 3) {
      array[at++] = end.x + (this.clip[i] - EYE) * shown
      array[at++] = end.y + this.clip[i + 1] * shown
      array[at++] = end.z + this.clip[i + 2] * shown
    }
    this.positions.needsUpdate = true
    this.normals.needsUpdate = true
  }
}
