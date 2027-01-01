import { Canvas, useThree } from '@react-three/fiber'
import { use, useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import type { Theme } from '@/config/theme'
import { skills, type SectionId, type SkillLayer } from '@/data/portfolio'
import { useMediaQuery } from '@/hooks/use-media-query'
import { CONTACT_IDLE, type ContactCue } from '@/stores/contact-cue'
import type { PanelSimulation } from './panels/simulation'
import { panelFontsReady } from './panels/textures'
import { usePanelInteraction } from './panels/use-panel-interaction'
import { SceneBoundary } from './scene-boundary'
import { CAMERA_DISTANCE, CAMERA_FOV } from './shared/camera'
import { ResolutionGuard } from './stage/resolution-guard'
import { Stage } from './stage/stage'

const CAMERA = { position: [0, 0, CAMERA_DISTANCE] as const, fov: CAMERA_FOV, near: 1, far: 40 }
/**
 * Batas resolusi, dari yang paling tajam. Perangkat yang tidak kuat turun setingkat demi setingkat;
 * berhenti di 1.25 supaya nama skill tetap mudah dibaca.
 */
const RESOLUTIONS_DESKTOP = [2, 1.6, 1.25]
const RESOLUTIONS_MOBILE = [1.5, 1.25]

interface StudioSceneProps {
  /** Section yang sedang aktif: menentukan susunan panel dan tempat Arka. */
  section: SectionId
  theme: Theme
  activeSkillId: string | null
  onActiveSkillChange: (id: string | null) => void
  /** Proyek yang sedang tampil di jendela proyek. Arka dan panelnya menanggapi saat angkanya berganti. */
  projectIndex?: number
  /** Pekerjaan yang sedang dibaca, 0 untuk yang teratas. Panel di samping Arka mengikuti stack-nya. */
  experienceIndex: number
  /** Lapisan yang sedang dibaca di section keahlian. null: stack-nya rapat. */
  skillLayer?: SkillLayer | null
  /** Yang sedang terjadi di section kontak. Karya di samping Arka berubah bentuk mengikutinya. */
  contactCue?: ContactCue
  /** true: tanpa gerakan mengapung, dan susunan berganti seketika. */
  reducedMotion: boolean
  /** Dipanggil saat WebGL gagal atau context hilang. */
  onError: () => void
}

/** Arka dan 14 panel skill. Panelnya bisa diseret, dan di section keahlian menjadi ubin di stack tiga lapis. Di section kontak semuanya diganti satu karya. */
export default function StudioScene({
  section,
  theme,
  activeSkillId,
  onActiveSkillChange,
  projectIndex = 0,
  experienceIndex,
  skillLayer = null,
  contactCue = CONTACT_IDLE,
  reducedMotion,
  onError,
}: StudioSceneProps) {
  use(panelFontsReady)

  const mobile = useMediaQuery('(max-width: 767px)')
  const pageVisible = usePageVisible()
  const simulationRef = useRef<PanelSimulation | null>(null)
  const [overFigure, setOverFigure] = useState(false)
  const resolutions = mobile ? RESOLUTIONS_MOBILE : RESOLUTIONS_DESKTOP
  const [resolutionLevel, setResolutionLevel] = useState(0)
  const resolution = resolutions[Math.min(resolutionLevel, resolutions.length - 1)]

  const { cursor, hovering, handlers, containerProps, release, reaction, react } = usePanelInteraction({
    simulationRef,
    selectable: section === 'skills',
    reducedMotion,
    activeSkillId,
    onActiveSkillChange,
  })
  const hoverFigure = useCallback((hovering: boolean) => setOverFigure(hovering), [])

  const [overCraft, setOverCraft] = useState(false)
  const [holdingCraft, setHoldingCraft] = useState(false)
  /** Dibaca di event berikutnya, sebelum render sempat terjadi. */
  const craftHeld = useRef(false)
  const holdCraft = useCallback((holding: boolean) => {
    craftHeld.current = holding
    setHoldingCraft(holding)
  }, [])
  const craftCursor = holdingCraft ? 'grabbing' : overCraft ? 'grab' : null

  const style: CSSProperties = {
    width: '100%',
    height: '100%',
    cursor: craftCursor ?? (cursor === 'auto' && overFigure ? 'pointer' : cursor),
    // Geseran vertikal tetap menggulir halaman; geseran horizontal bisa menyeret panel.
    touchAction: 'pan-y pinch-zoom',
  }

  return (
    <SceneBoundary onError={onError}>
      <div
        style={style}
        {...containerProps}
        onMouseDown={(event) => {
          containerProps.onMouseDown(event)
          // Isian yang sedang diketik tidak kehilangan fokus saat karyanya diputar.
          if (craftHeld.current) event.preventDefault()
        }}
      >
        <Canvas
          flat
          shadows="percentage"
          dpr={[1, resolution]}
          camera={CAMERA}
          frameloop={!pageVisible ? 'never' : reducedMotion ? 'demand' : 'always'}
          style={{ touchAction: 'inherit' }}
          onPointerMissed={release}
        >
          <ContextLossListener onError={onError} />
          {!reducedMotion && <ResolutionGuard resolutions={resolutions} onChange={setResolutionLevel} />}
          <Stage
            section={section}
            theme={theme}
            mobile={mobile}
            activeSkillId={activeSkillId}
            activeSkillIndex={skills.findIndex((skill) => skill.id === activeSkillId)}
            projectIndex={projectIndex}
            experienceIndex={experienceIndex}
            skillLayer={skillLayer}
            contactCue={contactCue}
            hovering={hovering}
            reducedMotion={reducedMotion}
            simulationRef={simulationRef}
            reaction={reaction}
            handlers={handlers}
            onFigureHover={hoverFigure}
            onReact={react}
            onCraftHover={setOverCraft}
            onCraftHold={holdCraft}
          />
        </Canvas>
      </div>
    </SceneBoundary>
  )
}

/**
 * R3F sengaja melepas context saat unmount. Listener ini ikut dilepas lebih dulu,
 * jadi hanya kehilangan context yang sungguhan yang dilaporkan.
 */
function ContextLossListener({ onError }: { onError: () => void }) {
  const canvas = useThree((state) => state.gl.domElement)
  useEffect(() => {
    canvas.addEventListener('webglcontextlost', onError)
    return () => canvas.removeEventListener('webglcontextlost', onError)
  }, [canvas, onError])
  return null
}

function usePageVisible() {
  return useSyncExternalStore(
    (notify) => {
      document.addEventListener('visibilitychange', notify)
      return () => document.removeEventListener('visibilitychange', notify)
    },
    () => !document.hidden,
  )
}
