import { useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { Vector3, type Group } from 'three'
import type { Theme } from '@/config/theme'
import { skills, type SectionId, type SkillLayer } from '@/data/portfolio'
import type { ContactCue } from '@/stores/contact-cue'
import { onProjectWindow, onSceneScroll, readProjectWindow } from '@/stores/scene-scroll'
import { Craft } from '../craft/craft'
import { CraftView } from '../craft/view'
import { Figure } from '../figure/figure'
import { FigureFragments } from '../figure/fragments/fragments'
import { Fragments } from '../figure/fragments/view'
import { reachOf } from '../figure/motion/reach'
import type { FigureReaction, FigureReactionKind, Hold, VanishState } from '../figure/types'
import { createComposition } from '../layout/create-composition'
import { stackShapeFor } from '../layout/skills'
import { ChangeCue } from '../panels/change-cue'
import { PanelSimulation } from '../panels/simulation'
import type { PanelHandlers } from '../panels/use-panel-interaction'
import { Panels } from '../panels/view'
import { runWhenIdle } from '../shared/use-prepared'
import { StackView } from '../skill-stack/view'
import { FigureStand } from './figure-stand'
import { GripOverlay } from './grip-overlay'
import { GroundShadow } from './ground-shadow'
import { Lights } from './lights'
import { SimulationDriver } from './simulation-driver'
import { useSettled } from './use-settled'

/** Pekerjaan yang terlewati lebih cepat dari ini saat menggulir tidak mengganti panel. */
const READING_DELAY_MS = 40
/** Panel pekerjaan baru menyala setelah tiba di tempatnya: lama kalau terbang, sebentar kalau hanya berputar. */
const ARRIVAL_TIME = 0.75
const FLIP_LIGHT = { delay: 0.3, gap: 0.06 }

/** Arka melirik formulir sebentar sebelum memandang karyanya. */
const FORM_GLANCE = 0.9

/** Section yang susunannya memerlukan lebar Arka di sana. */
const MEASURED_LATER: readonly SectionId[] = ['experience', 'projects']

/** Bayangan stack tidak ikut memudar bersama Arka. */
const HERE: { current: VanishState } = { current: { phase: 'here', amount: 0 } }

interface StageProps {
  section: SectionId
  theme: Theme
  mobile: boolean
  activeSkillIndex: number
  activeSkillId: string | null
  /** Proyek yang sedang tampil di halaman. */
  projectIndex: number
  /** Pekerjaan yang sedang dibaca di halaman. */
  experienceIndex: number
  /** Lapisan keahlian yang sedang dibaca di halaman. */
  skillLayer: SkillLayer | null
  /** Yang sedang terjadi di formulir dan tahap kerja. */
  contactCue: ContactCue
  /** Ada panel di bawah mouse. */
  hovering: boolean
  reducedMotion: boolean
  simulationRef: RefObject<PanelSimulation | null>
  reaction: RefObject<FigureReaction>
  handlers: PanelHandlers
  onFigureHover: (hovering: boolean) => void
  onReact: (kind: FigureReactionKind) => void
  onCraftHover: (hovering: boolean) => void
  onCraftHold: (holding: boolean) => void
}

export function Stage({
  section,
  theme,
  mobile,
  activeSkillIndex,
  activeSkillId,
  projectIndex,
  experienceIndex,
  skillLayer,
  contactCue,
  hovering,
  reducedMotion,
  simulationRef,
  reaction,
  handlers,
  onFigureHover,
  onReact,
  onCraftHover,
  onCraftHold,
}: StageProps) {
  const invalidate = useThree((state) => state.invalidate)
  const width = useThree((state) => state.size.width)
  const height = useThree((state) => state.size.height)
  const settledIndex = useSettled(experienceIndex, READING_DELAY_MS)
  const readIndex = reducedMotion ? experienceIndex : settledIndex
  const projectWindow = useSyncExternalStore(onProjectWindow, readProjectWindow)
  /** Isi yang sedang dibaca di section ini. */
  const item = section === 'experience' ? readIndex : section === 'projects' ? projectIndex : 0
  const frame = section === 'projects' ? projectWindow : null
  const composition = useMemo(
    () => createComposition(section, { width, height }, mobile, item, frame),
    [section, width, height, mobile, item, frame],
  )

  const lookTargetRef = useRef<Vector3 | null>(null)
  const stand = useRef<Group>(null)
  const lifted = useRef<Group>(null)
  const palm = useRef(new Vector3())
  const holdRef = useRef<Hold>({ grip: new Vector3(), clip: new Vector3(), ready: false, from: 'side', tied: false, amount: 0 })
  const [craft] = useState(() => new Craft())
  const [fragments] = useState(() => new FigureFragments())
  const [cue] = useState(() => new ChangeCue())
  const vanish = useRef<VanishState>(fragments.vanish)
  const previous = useRef({ section, mobile, item })

  // Layout effect: rumah pertama harus terpasang sebelum frame pertama digambar.
  useLayoutEffect(() => {
    const before = previous.current
    previous.current = { section, mobile, item }
    const moved = before.section !== section || before.mobile !== mobile
    const change = moved ? 'move' : before.item !== item ? 'exchange' : 'resize'
    if (simulationRef.current) simulationRef.current.setComposition(composition, change)
    else simulationRef.current = new PanelSimulation(composition)
    fragments.setBounds(composition.view, composition.ceiling)
    fragments.reroute(composition.figure)
    craft.setPlace(composition.craft)
  }, [composition, section, mobile, item, simulationRef, fragments, craft])
  useLayoutEffect(() => simulationRef.current?.setActive(activeSkillIndex), [activeSkillIndex, simulationRef])

  const focus = useStackFocus(skillLayer, skills[activeSkillIndex]?.layer ?? null, hovering)
  useLayoutEffect(() => simulationRef.current?.stack.setFocus(focus), [focus, simulationRef])

  const shown = useRef({ section, item, focus })
  const cuedPanels = composition.showcase.length
  useEffect(() => {
    const before = shown.current
    shown.current = { section, item, focus }
    const entered = before.section !== section
    if (reducedMotion || (entered && section !== 'experience')) {
      cue.stop()
      return
    }
    if (section === 'experience' && entered) {
      // Panelnya baru datang; Arka tidak perlu menunjuknya.
      cue.stop()
      cue.light(cuedPanels, ARRIVAL_TIME)
      return
    }
    if (section === 'skills') {
      if (before.focus !== focus && activeSkillIndex < 0) cue.glance()
      return
    }
    if (before.item === item) return
    if (section === 'experience') cue.light(cuedPanels, FLIP_LIGHT.delay, FLIP_LIGHT.gap)
    else if (section === 'projects') cue.keepLit(cuedPanels)
    else return
    cue.glance()
    // Panel yang sedang digenggam lebih penting bagi Arka; panel lain tetap menyala.
    if (!simulationRef.current?.isGrabbing()) onReact('present')
  }, [cue, section, item, focus, activeSkillIndex, cuedPanels, reducedMotion, simulationRef, onReact])

  useEffect(() => runWhenIdle(MEASURED_LATER.map((next) => () => reachOf(next))), [])

  const answered = useRef(contactCue)
  useEffect(() => {
    const before = answered.current
    answered.current = contactCue
    craft.setCue(contactCue)
    if (section !== 'contact' || reducedMotion || before === contactCue) return
    const { phase, field, step } = contactCue
    if (phase !== before.phase && phase === 'sent') onReact('nod')
    else if (step !== before.step || (phase !== before.phase && phase === 'sending')) onReact('present')
    if (step === 0 && field !== null && field !== before.field) cue.glance(FORM_GLANCE)
  }, [craft, cue, contactCue, section, reducedMotion, onReact])

  // Pada mode "demand" (gerak dikurangi) perubahan ref tidak memicu render sendiri.
  useEffect(() => invalidate(), [invalidate, theme, activeSkillId, focus, composition, contactCue, reducedMotion])

  // Di mode yang sama, benda yang menempel pada halaman tetap harus ikut tergulir.
  useEffect(() => (reducedMotion ? onSceneScroll(() => invalidate()) : undefined), [reducedMotion, invalidate])

  /** Arka terurai di tempatnya berdiri sekarang dan tersusun lagi di tempatnya pada komposisi ini. */
  const startVanish = useCallback(() => {
    if (reducedMotion || !stand.current) return
    const { x, y, z } = stand.current.position
    fragments.start({ x, y, z, scale: stand.current.scale.x }, composition.figure, mobile)
  }, [fragments, composition, mobile, reducedMotion])

  // Di HP Arka terlalu kecil di Skills: </> hanya beberapa piksel, jadi matanya tetap dua kapsul.
  const coding = section === 'skills' && !mobile
  const eyes = coding ? 'code' : section === 'contact' && contactCue.phase === 'sent' ? 'check' : 'capsules'

  return (
    <>
      <SimulationDriver
        simulationRef={simulationRef}
        lookTargetRef={lookTargetRef}
        fragments={fragments}
        cue={cue}
        craft={craft}
        liftedRef={lifted}
        lift={composition.lift}
        pixel={composition.pixel}
        reading={composition.reading}
        reducedMotion={reducedMotion}
      />
      <Lights theme={theme} mobile={mobile} viewWidth={composition.view.width} />
      <group ref={lifted}>
        <FigureStand
          standRef={stand}
          place={composition.figure}
          scroll={composition.figureScroll}
          pixel={composition.pixel}
          grip={composition.grip}
          holdRef={holdRef}
          vanish={vanish}
          reducedMotion={reducedMotion}
          onHover={onFigureHover}
        >
          <Figure
            section={section}
            theme={theme}
            reducedMotion={reducedMotion}
            eyes={eyes}
            lookTarget={lookTargetRef}
            reaction={reaction}
            palm={palm}
            holdRef={holdRef}
            onPoke={() => onReact('poke')}
            vanish={vanish}
            onVanish={startVanish}
          />
        </FigureStand>
        <GroundShadow theme={theme} ground={composition.ground} scroll={composition.figureScroll} pixel={composition.pixel} vanish={vanish} reducedMotion={reducedMotion} />
        <Fragments fragments={fragments} theme={theme} />
        <CraftView
          craft={craft}
          palm={palm}
          theme={theme}
          open={section === 'contact'}
          reducedMotion={reducedMotion}
          onHover={onCraftHover}
          onHold={onCraftHold}
          onTap={() => onReact('present')}
        />
      </group>
      <GroundShadow theme={theme} ground={composition.stackGround} scroll="skills" pixel={composition.pixel} vanish={HERE} reducedMotion={reducedMotion} />
      <GripOverlay
        x={width / 2 + (composition.grip?.x ?? 0) / composition.pixel}
        y={height / 2 - (composition.grip?.y ?? 0) / composition.pixel}
        open={composition.grip?.from === 'side'}
        unit={composition.figure.scale / composition.pixel}
        holdRef={holdRef}
      />
      <Panels
        simulationRef={simulationRef}
        size={composition.panel}
        theme={theme}
        activeSkillId={activeSkillId}
        showcase={composition.showcase}
        cue={cue}
        restLight={composition.restLight}
        reducedMotion={reducedMotion}
        handlers={handlers}
      />
      <StackView
        simulationRef={simulationRef}
        theme={theme}
        shape={stackShapeFor({ width, height }, mobile)}
        open={section === 'skills'}
      />
    </>
  )
}

/**
 * Lapisan yang dibuka. Skill yang dipilih dari halaman atau dengan ketukan ikut membuka lapisannya;
 * yang dipilih dengan hover tidak, supaya ubinnya tidak pergi dari bawah pointer.
 */
function useStackFocus(skillLayer: SkillLayer | null, activeLayer: SkillLayer | null, hovering: boolean) {
  const wanted = activeLayer ?? skillLayer
  const [shown, setShown] = useState({ skillLayer, focus: wanted })
  const scrolled = shown.skillLayer !== skillLayer
  const focus = !hovering ? wanted : scrolled ? skillLayer : shown.focus
  if (scrolled || focus !== shown.focus) setShown({ skillLayer, focus })
  return focus
}
