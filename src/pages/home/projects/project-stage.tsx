import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ProjectPan } from './project-pan'

/** Satu gambar yang sedang dipilih. */
export interface Shot {
  src: string
  alt: string
  phone: boolean
}

interface ProjectStageProps {
  /** null kalau proyek belum punya gambar. */
  shot: Shot | null
  /** Arah sapuan saat gambar berganti: 1 ke kanan, -1 ke kiri. */
  direction: 1 | -1
  canStep: boolean
  reducedMotion: boolean
  onStep: (direction: 1 | -1) => void
}

/** Jarak geser minimum, dalam px, supaya gambar berganti. */
const SWIPE_DISTANCE = 48
const DRAG_THRESHOLD = 8
/** Kalau gambar lambat dimuat, tampilan tetap berganti setelah selang ini. */
const LOAD_TIMEOUT = 900
/** Jeda sebelum halaman di pratinjau turun sendiri. Setelah gambar berganti, sapuannya ditunggu dulu. */
const HOVER_DELAY = 250
const WIPE_TIME = 320

interface Shown {
  /** Naik setiap gambar berganti, supaya gambar baru selalu mulai dari atas. */
  id: number
  current: Shot | null
  previous: Shot | null
  direction: 1 | -1
}

/** Ketukan jari atau pena pada gambar, bukan geseran dan bukan pada panah di tepi. */
const isTap = (event: PointerEvent, start: { x: number; y: number; dragging: boolean }) =>
  event.type === 'pointerup' &&
  event.pointerType !== 'mouse' &&
  !start.dragging &&
  Math.hypot(event.clientX - start.x, event.clientY - start.y) <= DRAG_THRESHOLD &&
  !(event.target instanceof Element && event.target.closest('button'))

export function ProjectStage({ shot, direction, canStep, reducedMotion, onStep }: ProjectStageProps) {
  const [shown, setShown] = useState<Shown>({ id: 0, current: shot, previous: null, direction })
  const stage = useRef<HTMLDivElement>(null)
  const displayed = useRef(shot)
  const pan = useRef<ProjectPan | null>(null)
  const hovered = useRef(false)
  const startTimer = useRef(0)
  const press = useRef<{ id: number; x: number; y: number; dragging: boolean; resume: boolean } | null>(null)
  const dragged = useRef(false)

  // Gambar baru ditunggu sampai siap, jadi sapuannya tidak pernah memperlihatkan bidang kosong.
  // Gambar pertama tidak lewat sini supaya baru dimuat saat bagian ini hampir terlihat.
  useEffect(() => {
    if (displayed.current === shot) return
    let cancelled = false
    const show = () => {
      if (cancelled || displayed.current === shot) return
      displayed.current = shot
      setShown((old) => ({ id: old.id + 1, current: shot, previous: old.current, direction }))
    }
    if (!shot) {
      const frame = requestAnimationFrame(show)
      return () => {
        cancelled = true
        cancelAnimationFrame(frame)
      }
    }
    const image = new Image()
    image.src = shot.src
    image.decode().then(show, show)
    const timer = setTimeout(show, LOAD_TIMEOUT)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [shot, direction])

  useEffect(() => () => clearTimeout(startTimer.current), [])

  useEffect(() => {
    if (!reducedMotion) return
    clearTimeout(startTimer.current)
    pan.current?.pause()
  }, [reducedMotion])

  const setVariable = (name: string, value: string) => stage.current?.style.setProperty(name, value)

  const straighten = () => {
    setVariable('--lean-x', '0')
    setVariable('--lean-y', '0')
  }

  const startPan = () => {
    clearTimeout(startTimer.current)
    straighten()
    pan.current?.start()
  }

  const startPanAfter = (delay: number) => {
    clearTimeout(startTimer.current)
    if (hovered.current && !reducedMotion) startTimer.current = window.setTimeout(startPan, delay)
  }

  /** Lapisan baru mengambil alih; lapisan lama diam di posisinya selama disapu. */
  const attachPan = useCallback((image: HTMLImageElement, frame: HTMLElement) => {
    // StrictMode memasang lapisan yang sama dua kali. Yang kedua tidak boleh membatalkan jadwal dari onLoad.
    if (pan.current) {
      clearTimeout(startTimer.current)
      pan.current.pause()
    }
    const next = new ProjectPan(image, frame)
    pan.current = next
    return () => {
      next.dispose()
      if (pan.current === next) pan.current = null
    }
  }, [])

  const startWhenLoaded = () => startPanAfter(shown.previous ? WIPE_TIME + HOVER_DELAY : HOVER_DELAY)

  const enter = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    hovered.current = true
    if (reducedMotion || !pan.current) return
    // Kalau masih dalam perjalanan ke atas, langsung lanjut dari situ.
    if (pan.current.position > 1) startPan()
    else startPanAfter(HOVER_DELAY)
  }

  const leave = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    hovered.current = false
    clearTimeout(startTimer.current)
    straighten()
    if (!reducedMotion) pan.current?.home(true)
  }

  /** Layar sentuh tidak punya hover, jadi ketukan pada gambar yang menjalankan dan menjedanya. */
  const togglePan = () => {
    const active = pan.current
    if (!active) return
    clearTimeout(startTimer.current)
    if (active.status === 'end') active.home(!reducedMotion)
    else if (reducedMotion) active.step()
    else if (active.status === 'running') active.pause()
    else startPan()
  }

  const startPress = (event: PointerEvent) => {
    dragged.current = false
    if (!event.isPrimary || event.button !== 0) return
    press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false, resume: false }
  }

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const current = press.current
    if (current?.id === event.pointerId) {
      const dx = event.clientX - current.x
      const sideways = Math.abs(dx) > DRAG_THRESHOLD && Math.abs(dx) > Math.abs(event.clientY - current.y)
      if (canStep && !current.dragging && sideways) {
        current.dragging = true
        dragged.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
        clearTimeout(startTimer.current)
        current.resume = pan.current?.status === 'running'
        if (current.resume) pan.current?.pause()
      }
      if (current.dragging && !reducedMotion) setVariable('--drag', `${dx * 0.35}px`)
      return
    }
    // Selama halaman bergerak, bingkainya dibiarkan tegak.
    if (reducedMotion || event.pointerType !== 'mouse' || pan.current?.status === 'running') return
    const box = event.currentTarget.getBoundingClientRect()
    setVariable('--lean-x', String(((event.clientX - box.left) / box.width) * 2 - 1))
    setVariable('--lean-y', String(((event.clientY - box.top) / box.height) * 2 - 1))
  }

  const endPress = (event: PointerEvent) => {
    const current = press.current
    if (current?.id !== event.pointerId) return
    press.current = null
    setVariable('--drag', '0px')
    const dx = event.clientX - current.x
    // pointercancel berarti browser mengambil alih geseran untuk menggulir halaman.
    if (event.type === 'pointerup' && current.dragging && Math.abs(dx) >= SWIPE_DISTANCE) onStep(dx < 0 ? 1 : -1)
    else if (current.resume) startPan()
    else if (isTap(event, current)) togglePan()
  }

  const stepFromEdge = (side: 1 | -1) => {
    if (!dragged.current) onStep(side)
  }

  const { id, current, previous } = shown
  const wiping = !reducedMotion && previous !== null
  const forward = shown.direction === 1
  const layers = wiping ? [{ key: id - 1, shot: previous }, { key: id, shot: current }] : [{ key: id, shot: current }]

  return (
    <div
      ref={stage}
      onPointerEnter={enter}
      onPointerDown={startPress}
      onPointerMove={move}
      onPointerUp={endPress}
      onPointerCancel={endPress}
      onPointerLeave={leave}
      // Geseran mendatar mengganti gambar; geseran tegak dan roda mouse tetap menggulir halaman.
      className="relative h-80 md:h-[clamp(14.5rem,100svh-49.25rem,30rem)] touch-pan-y touch-pinch-zoom overflow-hidden border-b border-line bg-bg select-none lg:h-[clamp(16.5rem,100svh-37.25rem,34rem)]"
    >
      {layers.map(({ key, shot: item }) => (
        <Layer
          key={key}
          shot={item}
          hidden={key !== id}
          first={key === 0}
          onAttach={attachPan}
          onLoad={key === id ? startWhenLoaded : undefined}
          className={wiping && key === id ? (forward ? 'animate-wipe-right' : 'animate-wipe-left') : ''}
        />
      ))}
      {wiping && (
        <span
          key={`line-${id}`}
          aria-hidden="true"
          onAnimationEnd={() => setShown((old) => ({ ...old, previous: null }))}
          className={`pointer-events-none absolute inset-0 border-accent ${
            forward ? 'animate-line-right border-r-2' : 'animate-line-left border-l-2'
          }`}
        />
      )}
      {canStep && (
        <>
          <Edge side={-1} onClick={stepFromEdge} />
          <Edge side={1} onClick={stepFromEdge} />
        </>
      )}
    </div>
  )
}

interface LayerProps {
  shot: Shot | null
  hidden: boolean
  /** Gambar pertama boleh dimuat belakangan; yang lain sudah siap saat ditampilkan. */
  first: boolean
  className: string
  onAttach: (image: HTMLImageElement, frame: HTMLElement) => () => void
  onLoad?: () => void
}

function Layer({ shot, hidden, first, className, onAttach, onLoad }: LayerProps) {
  const image = useRef<HTMLImageElement>(null)
  const frame = useRef<HTMLDivElement>(null)

  // Layout effect, supaya sudah terpasang sebelum gambar dari cache mengirim onLoad.
  useLayoutEffect(() => {
    if (image.current && frame.current) return onAttach(image.current, frame.current)
  }, [onAttach])

  return (
    <div aria-hidden={hidden} className={`absolute inset-0 bg-bg p-3 ${className}`}>
      {shot ? (
        // Bingkainya seukuran satu layar; gambar yang lebih panjang tersembunyi di bawahnya.
        <div className="[container-type:size] grid size-full place-items-center perspective-[75rem]">
          <div
            ref={frame}
            className={`project-frame overflow-hidden border-line bg-raised ${
              shot.phone
                ? 'aspect-[390/800] w-[min(100cqw,48.75cqh)] rounded-2xl border-4'
                : 'aspect-[16/10] w-[min(100cqw,160cqh)] rounded-lg border'
            }`}
          >
            <img
              ref={image}
              src={shot.src}
              alt={shot.alt}
              // Hanya untuk rasio sementara; setelah dimuat, tinggi aslinya yang dipakai.
              width={shot.phone ? 585 : 1280}
              height={shot.phone ? 1200 : 800}
              loading={first ? 'lazy' : 'eager'}
              decoding={first ? 'async' : 'sync'}
              draggable={false}
              onLoad={onLoad}
              className="h-auto w-full"
            />
          </div>
        </div>
      ) : (
        <p className="grid size-full place-items-center text-muted">No preview for this project yet.</p>
      )}
    </div>
  )
}

/** Tepi kiri dan kanan bisa diklik. Untuk keyboard dan pembaca layar sudah ada tombol langkah di bawahnya. */
function Edge({ side, onClick }: { side: 1 | -1; onClick: (side: 1 | -1) => void }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      onClick={() => onClick(side)}
      className={`group absolute inset-y-0 flex w-[18%] items-center px-3 ${side === 1 ? 'right-0 justify-end' : 'left-0'}`}
    >
      <span className="hidden size-10 place-items-center rounded-full border border-line bg-card text-muted transition-colors group-hover:border-muted group-hover:text-fg motion-reduce:transition-none md:grid">
        <svg
          viewBox="0 0 16 16"
          className="size-4 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
        >
          <path d={side === 1 ? 'm6 3 5 5-5 5' : 'm10 3-5 5 5 5'} />
        </svg>
      </span>
    </button>
  )
}
