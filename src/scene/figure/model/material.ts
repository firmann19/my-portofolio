import {
  BackSide,
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  Scene,
  Vector2,
  Vector3,
  Vector4,
  type Material,
  type Object3D,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three'
import { SKILL_TONES, STUDIO_PALETTES } from '@/config/studio'
import type { Theme } from '@/config/theme'
import { DISSOLVE_SWEEP } from '../fragments/fragments'
import { STROKES, type EyeStrokes } from './eyes'

/** Bahan-bahan Arka. Nomornya disimpan per titik di geometrinya. */
export const SWATCH = {
  suit: 0,
  joint: 1,
  rubber: 2,
  shell: 3,
  visor: 4,
  screen: 5,
  metal: 6,
  accent: 7,
  panel: 8,
  glow: 9,
} as const
const SWATCHES = Object.keys(SWATCH).length

/** [kekasaran, kelogaman, kuat pantulan tepi] */
const SURFACES: Record<keyof typeof SWATCH, [number, number, number]> = {
  suit: [0.86, 0, 0.35],
  joint: [0.8, 0, 0.6],
  rubber: [0.7, 0, 0.35],
  shell: [0.4, 0, 0.4],
  visor: [0.16, 0.1, 0],
  screen: [0.5, 0, 0],
  metal: [0.34, 0.85, 0.4],
  accent: [0.45, 0.45, 0.2],
  panel: [0.72, 0, 0.4],
  glow: [0.4, 0, 0],
}

/**
 * Baju astronot: kain abu-abu hangat yang terang dengan sendi grafit. Di tema terang kainnya lebih tua,
 * supaya siluetnya tetap terpisah dari latar.
 */
const SUIT_COLORS: Record<Theme, Record<'suit' | 'shell' | 'panel' | 'joint' | 'rubber' | 'visor', string>> = {
  dark: { suit: '#a39d93', shell: '#b9b4ab', panel: '#6b6f78', joint: '#3b414c', rubber: '#1d2129', visor: '#070a11' },
  light: { suit: '#8d8981', shell: '#a5a19a', panel: '#5b5f69', joint: '#343a45', rubber: '#1b1f27', visor: '#0a0e16' },
}

/** Layar editor kecil di unit dada: pusatnya, setengah lebar, dan setengah tingginya. */
export const SCREEN = { x: -0.047, y: 0.687, width: 0.092, height: 0.068 }
/** Terminal di lengan bawah kirinya; turn: arah hadapnya. */
export const TERMINAL = { x: 0.51, y: 0.195, z: 0.082, turn: 0.62, width: 0.052, height: 0.074 }

/** Titik tengah kedua mata pada sikap awal, di bidang tepat di balik kaca helm. */
const EYES = { y: 1.374, z: 0.19 }

/** Dua mata yang berpendar di balik kaca helm: satu-satunya raut Arka. */
export interface EyeLook {
  /** Geseran ke arah yang dilihat, dalam satuan Arka. */
  x: number
  y: number
  /** 0: terpejam. 1: terbuka. Sedikit lebih dari 1 saat ada yang menarik perhatiannya. */
  open: number
  /** Lebarnya terhadap ukuran biasa. */
  wide: number
  glow: number
}

const VERTEX_HEAD = /* glsl */ `
attribute float swatch;
attribute float shade;
varying float vSwatch;
varying float vShade;
varying vec3 vBind;
void main() {
  vSwatch = swatch;
  vShade = shade;
  vBind = position;
`

const DISSOLVE_HEAD = /* glsl */ `
uniform float uDissolve;
varying vec3 vBind;
float dissolveHash(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
// Badan hilang petak demi petak, seperti piksel yang dimatikan dari bawah ke atas.
float dissolveLeft() {
  vec3 cell = floor(vBind / 0.052);
  float height = clamp((cell.y * 0.052 + 1.6) / 3.2, 0.0, 1.0);
  return height * ${DISSOLVE_SWEEP.toFixed(2)} + dissolveHash(cell) * ${(1 - DISSOLVE_SWEEP).toFixed(2)} - uDissolve * 1.02;
}
`

const FRAGMENT_HEAD = /* glsl */ `
varying float vSwatch;
varying float vShade;
uniform vec3 uSwatchColor[${SWATCHES}];
uniform vec3 uSurface[${SWATCHES}];
uniform vec3 uRim;
uniform vec3 uGlassSky;
uniform vec3 uGlowColor;
uniform vec3 uGlowEdge;
uniform vec4 uStrokes[${STROKES}];
// Geseran, keterbukaan, dan lebar mata.
uniform vec4 uLook;
// Terang dan kekuatan goresan tengah.
uniform vec2 uGlow;
// Setengah tebal goresan.
uniform float uStroke;
// Letak kamera di ruang sikap awal kepala.
uniform vec3 uEyePoint;
uniform vec3 uCode[3];
uniform float uTime;
${DISSOLVE_HEAD}
float strokeAway(vec2 point, vec4 stroke) {
  vec2 along = stroke.zw - stroke.xy;
  vec2 from = point - stroke.xy;
  return length(from - along * clamp(dot(from, along) / max(dot(along, along), 1e-8), 0.0, 1.0));
}
void main() {
  int swatchId = int(vSwatch + 0.5);
  float dissolve = 1.0;
  if (uDissolve > 0.0) {
    dissolve = dissolveLeft();
    if (dissolve < 0.0) discard;
  }
`

/**
 * Kaca helm: langit yang memudar ke bawah, sabit bulan, dan cahaya tembaga di tepinya, dihitung dari arah pantulan
 * sehingga ikut bergeser saat kepalanya menoleh. Matanya digambar di bidang di belakang kaca, jadi terlihat berada di dalam.
 */
const FRAGMENT_VISOR = /* glsl */ `
if (swatchId == ${SWATCH.visor}) {
  vec3 facing = normalize(vViewPosition);
  vec3 mirror = reflect(-facing, normal);
  float edge = 1.0 - saturate(dot(normal, facing));
  // Langit di atas, tanah hangat di bawah, sabit bulan di kanan atas, dan kilau tipis di kiri atas.
  vec3 scene = uGlassSky * (0.04 + 0.2 * smoothstep(-0.1, 1.0, mirror.y));
  scene += uGlowEdge * 0.05 * smoothstep(0.35, 0.9, -mirror.y);
  float moon = length(mirror - normalize(vec3(0.76, 0.6, 0.2)));
  float crescent = (1.0 - smoothstep(0.255, 0.28, moon)) * smoothstep(0.255, 0.285, length(mirror - normalize(vec3(0.71, 0.55, 0.36))));
  scene += mix(uGlowEdge, uGlowColor, 0.35) * crescent * 0.55;
  scene += uGlowEdge * 0.09 * (1.0 - smoothstep(0.1, 0.75, moon));
  float across = length(normal.xy);
  float corner = dot(normal.xy / max(across, 1e-3), normalize(vec2(-0.9, 0.44)));
  scene += uGlassSky * 0.6 * smoothstep(0.62, 0.67, across) * (1.0 - smoothstep(0.7, 0.75, across)) * smoothstep(0.86, 0.985, corner);
  scene += uGlassSky * pow(edge, 3.0) * 0.45;
  totalEmissiveRadiance += scene;

  vec3 inward = vBind - uEyePoint;
  if (inward.z < -0.01) {
    vec3 behind = vBind + inward * ((vBind.z - ${EYES.z.toFixed(3)}) / -inward.z);
    vec2 spot = behind.xy - vec2(0.0, ${EYES.y.toFixed(3)}) - uLook.xy;
    // Tebal goresan tidak pernah kurang dari kira-kira satu piksel, supaya tetap terbaca di layar kecil.
    float pixel = length(fwidth(spot)) * 0.7;
    spot.x /= uLook.w;
    float away = 1e3;
    for (int i = 0; i < ${STROKES - 1}; i++) away = min(away, strokeAway(spot, uStrokes[i]));
    float middle = strokeAway(spot, uStrokes[${STROKES - 1}]);
    float stroke = max(uStroke * uLook.z, pixel * 0.55);
    float shine = 1.0 - smoothstep(stroke - pixel * 0.5, stroke + pixel * 0.5, away);
    shine = max(shine, (1.0 - smoothstep(stroke - pixel * 0.5, stroke + pixel * 0.5, middle)) * uGlow.y);
    float halo = max(exp(-max(away - stroke, 0.0) / 0.022), exp(-max(middle - stroke, 0.0) / 0.022) * uGlow.y) * 0.2;
    // Tengahnya terang, tepinya tembaga: cahaya lembut di balik kaca, bukan lampu.
    float depth = 1.0 - min(away, middle + 1e3 * (1.0 - uGlow.y)) / max(stroke, 1e-4);
    vec3 light = mix(uGlowEdge, uGlowColor, 0.3 + 0.7 * smoothstep(0.0, 0.5, depth));
    totalEmissiveRadiance += (light * shine + uGlowEdge * halo) * uGlow.x;
  }
}
`

/** Layar editor di dada dan terminal di lengan: beberapa baris kode berwarna. Baris terakhirnya sedang diketik. */
const FRAGMENT_SCREEN = /* glsl */ `
if (swatchId == ${SWATCH.screen}) {
  vec2 place = (vBind.xy - vec2(${SCREEN.x}, ${SCREEN.y})) / vec2(${SCREEN.width}, ${SCREEN.height});
  if (vBind.y < 0.4) {
    float along = dot(vBind.xz - vec2(${TERMINAL.x}, ${TERMINAL.z}), vec2(${Math.cos(TERMINAL.turn)}, ${-Math.sin(TERMINAL.turn)}));
    place = vec2(along / ${TERMINAL.width}, (vBind.y - ${TERMINAL.y}) / ${TERMINAL.height});
  }
  place = place * vec2(0.5, -0.5) + 0.5;
  float row = place.y * 6.0 - 0.5;
  float line = floor(row);
  float seed = fract(sin((line + 1.0) * 12.9898) * 43758.5453);
  float start = 0.12 + 0.13 * mod(line * 2.0, 3.0);
  float finish = min(start + 0.24 + 0.42 * seed, 0.9);
  if (line == 4.0) finish = mix(start, 0.86, smoothstep(0.0, 0.7, fract(uTime * 0.09)));
  float soft = fwidth(row);
  float inside = 1.0 - smoothstep(0.26 - soft * 0.5, 0.26 + soft * 0.5, abs(fract(row) - 0.5));
  inside *= step(0.0, line) * step(line, 4.0) * step(start, place.x) * step(place.x, finish);
  vec3 ink = uCode[int(mod(line, 3.0))];
  totalEmissiveRadiance += ink * inside * 0.95 + uCode[1] * 0.05;
}
// Lampu status dan lampu helm bernapas pelan.
if (swatchId == ${SWATCH.glow}) totalEmissiveRadiance += mix(uGlowColor, vec3(1.0), 0.35) * (0.94 + 0.1 * sin(uTime * 1.7));
`

/** Bagian yang tertutup digelapkan sendiri, karena cahaya sekitar di adegan tidak mengenal halangan. */
const FRAGMENT_SHADE = /* glsl */ `
if (swatchId == ${SWATCH.visor}) {
  reflectedLight.directSpecular *= 0.0;
  reflectedLight.indirectSpecular *= 0.3;
}
float open = 0.85 * vShade;
reflectedLight.indirectDiffuse *= open;
reflectedLight.indirectSpecular *= open;
reflectedLight.directDiffuse *= mix(1.0, vShade, 0.6);
#include <aomap_fragment>
`

const FRAGMENT_RIM = /* glsl */ `
#include <opaque_fragment>
float rimEdge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
gl_FragColor.rgb += uRim * pow(rimEdge, 3.2) * uSurface[swatchId].z * (0.55 + 0.45 * normal.y) * vShade;
if (uDissolve > 0.0) gl_FragColor.rgb = mix(uSwatchColor[${SWATCH.accent}], gl_FragColor.rgb, smoothstep(0.0, 0.03, dissolve));
`

/** Satu bahan untuk seluruh badan. Warna tema hanya mengganti uniform, jadi tidak ada kompilasi ulang. */
export class FigureMaterial {
  readonly surface = new MeshStandardMaterial()
  /** Bayangannya ikut terurai. */
  readonly depth = new MeshDepthMaterial()

  private readonly uniforms = {
    uSwatchColor: { value: Array.from({ length: SWATCHES }, () => new Color()) },
    uSurface: { value: Object.values(SURFACES).map(([x, y, z]) => new Color(x, y, z)) },
    uRim: { value: new Color() },
    uGlassSky: { value: new Color('#9fb4d8') },
    uGlowColor: { value: new Color() },
    uGlowEdge: { value: new Color() },
    uStrokes: { value: Array.from({ length: STROKES }, () => new Vector4()) },
    uLook: { value: new Vector4(0, 0, 1, 1) },
    uGlow: { value: new Vector2(1, 0) },
    uStroke: { value: 0.01 },
    uEyePoint: { value: new Vector3(0, 0, 14) },
    uCode: { value: Array.from({ length: 3 }, () => new Color()) },
    uTime: { value: 0 },
    uDissolve: { value: 0 },
  }
  private environment: WebGLRenderTarget | null = null

  constructor() {
    this.extend(this.surface, (shader) => {
      shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX_HEAD)
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', FRAGMENT_HEAD)
        .replace('#include <color_fragment>', 'diffuseColor.rgb = uSwatchColor[swatchId];')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = uSurface[swatchId].x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uSurface[swatchId].y;')
        .replace('#include <emissivemap_fragment>', FRAGMENT_VISOR + FRAGMENT_SCREEN)
        .replace('#include <aomap_fragment>', FRAGMENT_SHADE)
        .replace('#include <opaque_fragment>', FRAGMENT_RIM)
    })
    this.extend(this.depth, (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        'void main() {',
        'varying vec3 vBind;\nvoid main() {\n  vBind = position;',
      )
      shader.fragmentShader = shader.fragmentShader.replace(
        'void main() {',
        `${DISSOLVE_HEAD}\nvoid main() {\n  if (uDissolve > 0.0 && dissolveLeft() < 0.0) discard;`,
      )
    })
  }

  /** Cahaya studio untuk pantulan logam dan layar; dibuat sekali, tanpa berkas gambar. */
  light(renderer: WebGLRenderer) {
    if (this.environment) return
    const generator = new PMREMGenerator(renderer)
    const studio = createStudio()
    this.environment = generator.fromScene(studio, 0.03)
    this.surface.envMap = this.environment.texture
    generator.dispose()
    disposeAll(studio)
  }

  paint(theme: Theme) {
    const { metal, rim, accent } = STUDIO_PALETTES[theme]
    const { uSwatchColor, uRim, uGlowColor, uGlowEdge, uCode } = this.uniforms
    const colors = uSwatchColor.value
    const suit = SUIT_COLORS[theme]
    colors[SWATCH.suit].set(suit.suit)
    colors[SWATCH.joint].set(suit.joint)
    colors[SWATCH.rubber].set(suit.rubber)
    colors[SWATCH.shell].set(suit.shell)
    colors[SWATCH.visor].set(suit.visor)
    colors[SWATCH.screen].set(suit.visor)
    colors[SWATCH.metal].set(metal)
    colors[SWATCH.panel].set(suit.panel)
    colors[SWATCH.glow].set(suit.visor)
    colors[SWATCH.accent].set(accent)
    const { frontend, backend, database } = SKILL_TONES.dark
    uCode.value.forEach((ink, index) => ink.set([backend, frontend, database][index].rest))
    uRim.value.set(rim).multiplyScalar(theme === 'dark' ? 1.05 : 0.3)
    uGlowEdge.value.set(STUDIO_PALETTES.dark.accent)
    uGlowColor.value.copy(uGlowEdge.value).lerp(tint.set('#fff3e2'), 0.72)
    this.surface.envMapIntensity = theme === 'dark' ? 0.5 : 0.7
  }

  /** @param viewer letak kamera di ruang sikap awal kepala, supaya mata tampak berada di balik kaca. */
  express({ x, y, open, wide, glow }: EyeLook, { values, middle, radius, open: lid }: EyeStrokes, viewer: Vector3, time: number) {
    const { uStrokes, uStroke, uLook, uGlow, uEyePoint, uTime } = this.uniforms
    uStrokes.value.forEach((stroke, index) => stroke.fromArray(values, index * 4))
    uStroke.value = radius
    uLook.value.set(x, y, open * lid, Math.max(wide, 0.05))
    // Mata yang menutup meredup, bukan hanya menipis.
    uGlow.value.set(glow * Math.min(open * lid, 1) ** 0.6, middle)
    uEyePoint.value.copy(viewer)
    uTime.value = time
  }

  dissolve(amount: number) {
    this.uniforms.uDissolve.value = amount
  }

  dispose() {
    this.surface.dispose()
    this.depth.dispose()
    this.environment?.dispose()
    this.environment = null
  }

  private extend(material: Material, change: (shader: WebGLProgramParametersWithUniforms) => void) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms)
      change(shader)
    }
    material.customProgramCacheKey = () => `arka-${material.type}`
  }
}

const tint = new Color()

/** Ruang foto sederhana: dinding redup dengan beberapa lampu bidang. */
function createStudio() {
  const scene = new Scene()
  const box = new BoxGeometry()
  const panel = (color: string, power: number, size: [number, number, number], position: [number, number, number]) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) })
    const mesh = new Mesh(box, material)
    mesh.scale.set(...size)
    mesh.position.set(...position)
    scene.add(mesh)
    return material
  }
  panel('#4b5260', 0.55, [20, 14, 20], [0, 0, 0]).side = BackSide
  panel('#ffffff', 5, [7, 0.1, 5], [0, 6.5, 2])
  panel('#f1f5ff', 5, [0.1, 8, 2.4], [-8.5, 1.5, 3])
  panel('#dfe7f7', 3.4, [0.1, 8, 1.6], [8.5, 1.5, -2.5])
  panel('#20242c', 0.4, [18, 0.1, 18], [0, -6.8, 0])
  return scene
}

function disposeAll(scene: Object3D) {
  scene.traverse((part) => {
    if (!(part instanceof Mesh)) return
    part.geometry.dispose()
    part.material.dispose()
  })
}
