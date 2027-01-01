import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useState } from 'react'
import { CanvasTexture, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { STUDIO_PALETTES } from '@/config/studio'
import type { Theme } from '@/config/theme'
import { GLYPHS, MAX_FRAGMENTS, type FigureFragments } from './fragments'

const TILE = 64
const COLUMNS = GLYPHS.length + 1

function createAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = TILE * COLUMNS
  canvas.height = TILE
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#fff'
    context.fillRect(6, 6, TILE - 12, TILE - 12)
    context.font = `600 ${TILE * 0.8}px 'JetBrains Mono Variable', ui-monospace, monospace`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    GLYPHS.forEach((glyph, index) => context.fillText(glyph, TILE * (index + 1.5), TILE * 0.53))
  }
  return new CanvasTexture(canvas)
}

const vertexShader = /* glsl */ `
attribute vec4 place;
attribute vec4 look;
varying vec2 vAtlas;
varying vec2 vLook;
void main() {
  float c = cos(look.x);
  float s = sin(look.x);
  vec2 corner = mat2(c, s, -s, c) * position.xy * place.w;
  // Selalu menghadap kamera.
  vec4 center = modelViewMatrix * vec4(place.xyz, 1.0);
  center.xy += corner;
  gl_Position = projectionMatrix * center;
  vAtlas = vec2((look.y + uv.x) / ${COLUMNS.toFixed(1)}, uv.y);
  vLook = look.zw;
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D uAtlas;
uniform vec3 uColor;
uniform vec3 uAccent;
varying vec2 vAtlas;
varying vec2 vLook;
void main() {
  float alpha = texture2D(uAtlas, vAtlas).a * vLook.x;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(mix(uColor, uAccent, vLook.y), alpha);
  #include <colorspace_fragment>
}
`

/** Satu mesh berisi semua serpihan, jadi hanya satu kali gambar. */
class FragmentMesh {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>
  private readonly atlas = createAtlas()
  private readonly place: InstancedBufferAttribute
  private readonly look: InstancedBufferAttribute

  constructor() {
    const plane = new PlaneGeometry(1, 1)
    const geometry = new InstancedBufferGeometry()
    geometry.index = plane.index
    geometry.setAttribute('position', plane.getAttribute('position'))
    geometry.setAttribute('uv', plane.getAttribute('uv'))
    this.place = new InstancedBufferAttribute(new Float32Array(MAX_FRAGMENTS * 4), 4).setUsage(DynamicDrawUsage)
    this.look = new InstancedBufferAttribute(new Float32Array(MAX_FRAGMENTS * 4), 4).setUsage(DynamicDrawUsage)
    geometry.setAttribute('place', this.place)
    geometry.setAttribute('look', this.look)
    geometry.instanceCount = 0
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uAtlas: { value: this.atlas },
        uColor: { value: new Color() },
        uAccent: { value: new Color() },
      },
    })
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.mesh.raycast = () => {}
  }

  paint(theme: Theme) {
    const palette = STUDIO_PALETTES[theme]
    const { uColor, uAccent } = this.mesh.material.uniforms
    uColor.value.set(theme === 'dark' ? palette.rim : palette.graphite)
    uAccent.value.set(palette.accent)
  }

  update({ count, places, looks }: FigureFragments) {
    const { geometry } = this.mesh
    geometry.instanceCount = count
    if (count === 0) return
    this.upload(this.place, places, count)
    this.upload(this.look, looks, count)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.atlas.dispose()
  }

  private upload(attribute: InstancedBufferAttribute, data: Float32Array, count: number) {
    attribute.array.set(data)
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, count * 4)
    attribute.needsUpdate = true
  }
}

/** Serpihan Arka. Geraknya dihitung di fragments.ts; komponen ini hanya menggambarnya. */
export function Fragments({ fragments, theme }: { fragments: FigureFragments; theme: Theme }) {
  const [view] = useState(() => new FragmentMesh())
  useEffect(() => () => view.dispose(), [view])
  useLayoutEffect(() => view.paint(theme), [view, theme])
  useFrame(() => view.update(fragments))
  return <primitive object={view.mesh} />
}
