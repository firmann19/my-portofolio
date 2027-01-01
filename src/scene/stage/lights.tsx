import { MathUtils } from 'three'
import { STUDIO_LIGHTS } from '@/config/studio'
import type { Theme } from '@/config/theme'

interface LightsProps {
  theme: Theme
  mobile: boolean
  viewWidth: number
}

export function Lights({ theme, mobile, viewWidth }: LightsProps) {
  const { sky, ground, ambient, key, fill, shadow } = STUDIO_LIGHTS[theme]
  // Bayangan mencakup seluruh bidang yang terlihat. Dibulatkan supaya jarang dibuat ulang.
  const reach = MathUtils.clamp(Math.ceil(viewWidth / 2) + 1, 3, 8)

  return (
    <>
      <hemisphereLight color={sky} groundColor={ground} intensity={ambient} />
      <directionalLight
        key={reach}
        position={[-3, 3.4, 8]}
        intensity={key}
        castShadow
        // Bidangnya dua kali lebih lebar daripada tinggi, jadi petanya juga.
        shadow-mapSize={mobile ? [1024, 1024] : [2048, 1024]}
        shadow-radius={5}
        shadow-intensity={shadow}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-near={2}
        shadow-camera-far={18}
      />
      <directionalLight position={[6, 1, 4]} intensity={fill} />
    </>
  )
}
