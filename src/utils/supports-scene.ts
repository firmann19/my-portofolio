/** false kalau browser tidak punya WebGL2 atau pengunjung menyalakan mode hemat data. */
export function supportsScene(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (connection?.saveData) return false

  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return false
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return true
}
