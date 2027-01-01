import { useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import {
  BackSide,
  MeshDepthMaterial,
  type Camera,
  type DirectionalLight,
  type InstancedMesh,
  type Material,
  type Mesh,
  type Object3D,
  type Scene,
  type WebGLProgram,
  type WebGLRenderer,
} from 'three'

/** Pembuka halaman tampil dan tenang dulu, baru benda section lain disiapkan. */
const START_DELAY_MS = 1200
/** Browser yang terus sibuk tetap mengerjakan satu bagian setelah selang ini. */
const IDLE_LIMIT_MS = 400

const isMesh = (object: Object3D): object is Mesh => (object as Mesh).isMesh === true

function whenIdle(work: () => void) {
  // Safari belum punya requestIdleCallback.
  if (typeof window.requestIdleCallback !== 'function') {
    const timer = window.setTimeout(work, 50)
    return () => window.clearTimeout(timer)
  }
  const request = window.requestIdleCallback(work, { timeout: IDLE_LIMIT_MS })
  return () => window.cancelIdleCallback(request)
}

/** Hitungan yang akan diperlukan nanti, dikerjakan satu per satu di waktu luang. */
export function runWhenIdle(jobs: readonly (() => unknown)[]) {
  const left = [...jobs]
  let cancel = () => {}
  const next = () => {
    left.shift()?.()
    if (left.length > 0) cancel = whenIdle(next)
  }
  const timer = window.setTimeout(() => (cancel = whenIdle(next)), START_DELAY_MS)
  return () => {
    window.clearTimeout(timer)
    cancel()
  }
}

/** Peta bayangan cahaya utama. Shader bayangan bergantung pada tujuan gambarnya. */
function findShadowMap(scene: Scene) {
  let found: DirectionalLight['shadow']['map'] = null
  scene.traverseVisible((object) => {
    const light = object as DirectionalLight
    if (light.isDirectionalLight && light.castShadow) found = light.shadow.map
  })
  return found
}

/**
 * Susun shader satu benda, lalu baca daftar isiannya. three baru membacanya saat pertama menggambar,
 * dan pembacaan itu menunggu GPU, jadi lebih baik selesai di sini.
 */
async function compile(gl: WebGLRenderer, object: Mesh, material: Material, camera: Camera, scene: Scene) {
  await gl.compileAsync(object, camera, scene)
  const { currentProgram } = gl.properties.get(material) as { currentProgram?: WebGLProgram }
  currentProgram?.getUniforms()
}

/** Satu pekerjaan kecil per shader: bahan yang terlihat, lalu bahan bayangannya. */
function listJobs(root: Object3D, depth: Material, gl: WebGLRenderer, scene: Scene, camera: Camera) {
  const jobs: (() => Promise<unknown>)[] = []
  const shadows = new Set<string>()
  root.traverse((object) => {
    if (!isMesh(object)) return
    const shown = object.material as Material
    jobs.push(() => compile(gl, object, shown, camera, scene))
    if (!object.castShadow) return
    const material = object.customDepthMaterial ?? depth
    const kind = `${material.uuid} ${(object as InstancedMesh).isInstancedMesh === true}`
    if (shadows.has(kind)) return
    shadows.add(kind)
    jobs.push(() => {
      const target = gl.getRenderTarget()
      // three menggambar bayangan dari sisi belakang; harus sama supaya shadernya dipakai lagi.
      material.side = BackSide
      object.material = material
      gl.setRenderTarget(findShadowMap(scene))
      // Penyusunannya dimulai saat dipanggil, jadi tujuan gambar dan bahannya boleh langsung dikembalikan.
      const done = compile(gl, object, material, camera, scene)
      gl.setRenderTarget(target)
      object.material = shown
      return done
    })
  })
  return jobs
}

/**
 * Siapkan shader sebuah benda sebelum pertama kali terlihat. Tanpa ini browser baru menyusunnya saat benda itu muncul,
 * dan halaman berhenti sampai selesai. Dikerjakan satu per satu di waktu luang; `needed` berarti sekarang juga.
 */
export function usePrepared(root: RefObject<Object3D | null>, needed: boolean, onReady?: () => void) {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  const done = useRef(false)
  const ready = useRef(onReady)
  useEffect(() => {
    ready.current = onReady
  }, [onReady])

  useEffect(() => {
    if (done.current || !root.current) return
    const depth = new MeshDepthMaterial()
    const jobs = listJobs(root.current, depth, gl, scene, camera)
    let stopped = false
    let cancel = () => {}
    const finish = () => {
      if (stopped) return
      done.current = true
      ready.current?.()
    }
    const next = () => {
      const job = jobs.shift()
      if (!job) return finish()
      void job().then(() => {
        if (!stopped) cancel = whenIdle(next)
      })
    }
    if (needed) void Promise.all(jobs.splice(0).map((job) => job())).then(finish)
    else {
      const timer = window.setTimeout(() => (cancel = whenIdle(next)), START_DELAY_MS)
      cancel = () => window.clearTimeout(timer)
    }
    return () => {
      stopped = true
      cancel()
    }
  }, [root, needed, gl, scene, camera])
}
