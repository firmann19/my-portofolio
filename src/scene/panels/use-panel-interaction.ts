import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import { skills, type SectionId } from '@/data/portfolio'
import type { FigureReaction, FigureReactionKind } from '../figure/types'
import { CardTouch } from './card-touch'
import type { PanelSimulation } from './simulation'

/** Jeda singkat saat pointer melewati celah antar panel, supaya panel tidak berkedip. */
const LEAVE_DELAY_MS = 60
const DRAG_THRESHOLD_MOUSE = 6
const DRAG_THRESHOLD_TOUCH = 10

export interface PanelHandlers {
  enter: (index: number) => void
  leave: () => void
  press: (index: number, event: PointerEvent) => void
  tap: (index: number) => void
}

interface Press {
  index: number
  pointerId: number
  touch: boolean
  startX: number
  startY: number
  dragging: boolean
}

interface InteractionOptions {
  simulationRef: RefObject<PanelSimulation | null>
  section: SectionId
  reducedMotion: boolean
  activeSkillId: string | null
  onActiveSkillChange: (id: string | null) => void
}

export function usePanelInteraction({
  simulationRef,
  section,
  reducedMotion,
  activeSkillId,
  onActiveSkillChange,
}: InteractionOptions) {
  /** Di section keahlian panel adalah ubin yang dipilih dan ditekan. Di section lain panel bisa didorong dan diseret. */
  const selectable = section === 'skills'
  const [touch] = useState(() => new CardTouch())
  const reaction = useRef<FigureReaction>({ kind: 'poke', count: 0 })
  const [hovering, setHovering] = useState(false)
  const [dragging, setDragging] = useState(false)
  /** Panel yang dipilih lewat kanvas, bukan lewat tombol HTML. */
  const pointedId = useRef<string | null>(null)
  const leaveTimer = useRef<number>(undefined)
  const pressed = useRef<Press | null>(null)
  /** Browser tetap mengirim click setelah menyeret; yang itu diabaikan. */
  const ignoreClick = useRef(false)

  // Event pointer bisa datang lebih cepat daripada render berikutnya, jadi handler membaca ref.
  const latest = useRef({ activeSkillId, onActiveSkillChange, selectable, reducedMotion })
  useLayoutEffect(() => {
    latest.current = { activeSkillId, onActiveSkillChange, selectable, reducedMotion }
  }, [activeSkillId, onActiveSkillChange, selectable, reducedMotion])

  const react = useCallback(
    (kind: FigureReactionKind) => {
      reaction.current = { kind, count: reaction.current.count + 1 }
    },
    [],
  )

  // Berlaku juga saat pilihan datang dari tombol HTML.
  useEffect(() => {
    if (activeSkillId !== null) react('pick')
  }, [activeSkillId, react])

  const select = useCallback((id: string | null) => {
    if (latest.current.activeSkillId === id) return
    latest.current.activeSkillId = id
    latest.current.onActiveSkillChange(id)
  }, [])

  const release = useCallback(() => {
    window.clearTimeout(leaveTimer.current)
    const id = pointedId.current
    pointedId.current = null
    setHovering(false)
    simulationRef.current?.setHovering(false)
    // Tombol HTML mungkin sudah memilih keahlian lain; jangan ditimpa.
    if (id !== null && latest.current.activeSkillId === id) select(null)
  }, [select, simulationRef])

  useEffect(() => {
    if (selectable) return release
  }, [selectable, release])
  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])
  useEffect(() => touch.listen(), [touch])
  useEffect(() => () => touch.moveAway(), [touch, section])

  const handlers = useMemo<PanelHandlers>(() => {
    const point = (index: number) => {
      window.clearTimeout(leaveTimer.current)
      if (!latest.current.selectable) return
      pointedId.current = skills[index].id
      select(skills[index].id)
    }
    return {
      enter: (index) => {
        if (pressed.current?.dragging) return
        touch.enter(index)
        point(index)
        setHovering(latest.current.selectable || !latest.current.reducedMotion)
        simulationRef.current?.setHovering(true)
      },
      leave: () => {
        if (pressed.current?.dragging) return
        window.clearTimeout(leaveTimer.current)
        leaveTimer.current = window.setTimeout(() => {
          touch.leave()
          release()
        }, LEAVE_DELAY_MS)
      },
      press: (index, event) => {
        ignoreClick.current = false
        if (event.button !== 0 || !event.isPrimary) return
        touch.press(index, event)
        if (latest.current.reducedMotion) return
        const byFinger = event.pointerType === 'touch'
        pressed.current = {
          index,
          pointerId: event.pointerId,
          touch: byFinger,
          startX: event.clientX,
          startY: event.clientY,
          dragging: false,
        }
        simulationRef.current?.press(index)
        // Tanpa ini, mouse yang bergerak cepat ke atas teks halaman melepaskan panel.
        if (!byFinger && !latest.current.selectable && event.target instanceof Element) event.target.setPointerCapture(event.pointerId)
      },
      tap: (index) => {
        if (ignoreClick.current) return
        touch.tap(index)
        point(index)
        if (!latest.current.reducedMotion) simulationRef.current?.nudge(index)
      },
    }
  }, [release, select, simulationRef, touch])

  const movePointer = (event: ReactPointerEvent<HTMLElement>) => {
    const world = simulationRef.current
    if (!world || reducedMotion) return
    const bounds = event.currentTarget.getBoundingClientRect()
    world.setPointer(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    )

    const press = pressed.current
    // Ubin di stack hanya ditekan, tidak diseret.
    if (selectable || !press || press.dragging || press.pointerId !== event.pointerId) return
    const dx = Math.abs(event.clientX - press.startX)
    const dy = Math.abs(event.clientY - press.startY)
    if (Math.hypot(dx, dy) < (press.touch ? DRAG_THRESHOLD_TOUCH : DRAG_THRESHOLD_MOUSE)) return
    // Geseran vertikal milik halaman: browser akan mengirim pointercancel dan menggulir.
    if (press.touch && dy > dx) return
    press.dragging = true
    ignoreClick.current = true
    setDragging(true)
    handlers.enter(press.index)
    world.grab(press.index)
    touch.grab(press.index, press.pointerId)
    react('grab')
  }

  const endPress = (event: ReactPointerEvent<HTMLElement>) => {
    const world = simulationRef.current
    const press = pressed.current
    if (event.pointerType === 'touch') world?.clearPointer()
    if (!press || press.pointerId !== event.pointerId) return
    pressed.current = null
    world?.releasePress()
    if (!press.dragging) return
    setDragging(false)
    if (world?.release()) react('throw')
    // Panel terbang menjauh dari mouse yang diam. Di layar sentuh, pilihan bertahan seperti setelah diketuk.
    if (press.touch) return
    touch.leave()
    release()
  }

  const containerProps = {
    onPointerMove: movePointer,
    onPointerUp: endPress,
    onPointerCancel: endPress,
    onLostPointerCapture: endPress,
    onPointerLeave: () => {
      if (!pressed.current) simulationRef.current?.clearPointer()
    },
    onMouseDown: (event: MouseEvent) => {
      // Cegah pemilihan teks dan hilangnya fokus tombol selama panel dipegang.
      if (pressed.current) event.preventDefault()
    },
  }

  const cursor = dragging ? 'grabbing' : hovering ? (selectable ? 'pointer' : 'grab') : 'auto'
  return { cursor, hovering, handlers, containerProps, release, reaction, react }
}
