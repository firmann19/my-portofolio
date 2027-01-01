/** Dipakai kanvas, tata letak, dan simulasi, supaya ketiganya memakai perspektif yang sama. */
export const CAMERA_DISTANCE = 14
export const CAMERA_FOV = 22

/** Tinggi bidang yang terlihat pada z = 0, dalam satuan dunia. */
export const WORLD_HEIGHT = 2 * CAMERA_DISTANCE * Math.tan((CAMERA_FOV * Math.PI) / 360)

/** Geseran di bidang z = 0 yang tampak sama jauhnya di layar untuk benda di kedalaman `z`. */
export const atDepth = (shift: number, z: number) => shift * (1 - z / CAMERA_DISTANCE)
