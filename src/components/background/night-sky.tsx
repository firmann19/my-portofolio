import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { Theme } from '@/config/theme'
import type { SectionId } from '@/data/portfolio'
import './night-sky.css'
import { createRandom, paintGlow, paintMist, paintMoon } from './night-sky-art'

interface Star {
  /** Letak dalam persen layar. */
  x: number
  y: number
  radius: number
  opacity: number
}

/** Hasil pangkat di Node dan di browser bisa berbeda di angka terakhir, padahal HTML keduanya harus sama. */
const round = (value: number) => Math.round(value * 1000) / 1000

const STARS: Star[] = (() => {
  const random = createRandom(8123)
  const stars = Array.from({ length: 84 }, () => {
    const near = random() ** 3
    return { x: round(random() * 100), y: round(random() ** 1.3 * 100), radius: round(0.5 + near * 0.6), opacity: round(0.2 + near * 0.4) }
  })
  // Kolom teks hero dikosongkan, supaya tidak ada titik terang di sela hurufnya.
  // Tempat bulan juga, di layar lebar dan di HP: sisi gelapnya tembus pandang.
  const inside = ({ x, y }: Star, left: number, right: number, top: number, bottom: number) =>
    x > left && x < right && y > top && y < bottom
  return stars.filter(
    (star) => !inside(star, 7, 48, 18, 84) && !inside(star, 66, 92, 11, 50) && !inside(star, 48, 92, 54, 76),
  )
})()

/** Bintang yang kalau diperhatikan ternyata potongan kode. Tidak ada yang berada di kolom teks. */
const GLYPHS = [
  { text: '{', x: 53, y: 9.5, size: 13, opacity: 0.34 },
  { text: '=>', x: 87.5, y: 9, size: 11, opacity: 0.3 },
  { text: '</>', x: 29, y: 11.5, size: 10, opacity: 0.26 },
  { text: ';', x: 50, y: 31, size: 13, opacity: 0.32 },
  { text: '{ }', x: 3.6, y: 41, size: 11, opacity: 0.28 },
  { text: '( )', x: 48.5, y: 64, size: 10, opacity: 0.28 },
  { text: '=>', x: 4.2, y: 83, size: 10, opacity: 0.24, mobile: true },
  { text: '</>', x: 53, y: 90.5, size: 11, opacity: 0.3, mobile: true },
  { text: '}', x: 88.5, y: 88, size: 13, opacity: 0.32, mobile: true },
]

/** Rasi bintang berbentuk riwayat commit: node [x, y, jari-jari] dan garis antar indeksnya. */
interface CommitGraph {
  width: number
  height: number
  nodes: [number, number, number][]
  links: [number, number][]
  /** Commit yang sesekali menyala. */
  lit: number[]
}

/** Di layar lebar: berdiri di margin kanan, yang tidak pernah dilewati teks. */
const TALL_GRAPH: CommitGraph = {
  width: 100,
  height: 520,
  nodes: [
    // Cabang utama, dari commit terbaru di atas.
    [47, 10, 2.4], [42, 74, 1.7], [48, 138, 2.1], [43, 214, 1.6], [47, 272, 2.6], [41, 350, 1.7], [46, 428, 2.1], [43, 508, 1.5],
    // Cabang kanan: lepas dari commit 5 dan bergabung di commit 1.
    [76, 304, 1.6], [81, 226, 2.1], [73, 128, 1.6],
    // Cabang kiri: lepas dari commit 6 dan bergabung di commit 4.
    [15, 386, 1.9], [19, 318, 1.5],
  ],
  links: [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7],
    [5, 8], [8, 9], [9, 10], [10, 1],
    [6, 11], [11, 12], [12, 4],
  ],
  lit: [9, 0, 11],
}

/** Di HP: sepotong pendek yang rebah di sebelah kanan judul. */
const SMALL_GRAPH: CommitGraph = {
  width: 130,
  height: 36,
  nodes: [[5, 25, 1.4], [34, 27, 1.8], [68, 24, 1.4], [98, 27, 1.9], [125, 24, 1.4], [55, 9, 1.6], [80, 10, 1.3]],
  links: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 3]],
  lit: [5],
}

function Constellation({ graph, className }: { graph: CommitGraph; className: string }) {
  const { width, height, nodes, links, lit } = graph
  return (
    <div className={`night-sky-graph ${className}`}>
      <svg viewBox={`0 0 ${width} ${height}`}>
        {links.map(([from, to]) => (
          <line key={`${from}-${to}`} x1={nodes[from][0]} y1={nodes[from][1]} x2={nodes[to][0]} y2={nodes[to][1]} />
        ))}
        {nodes.map(([x, y, radius], index) => (
          <circle key={index} cx={x} cy={y} r={radius} />
        ))}
      </svg>
      {lit.map((index, turn) => (
        <span
          key={index}
          className="night-sky-commit"
          style={{
            left: `${(nodes[index][0] / width) * 100}%`,
            top: `${(nodes[index][1] / height) * 100}%`,
            animationDelay: `${3 + turn * 7}s`,
          }}
        />
      ))}
    </div>
  )
}

const subscribeVisibility = (notify: () => void) => {
  document.addEventListener('visibilitychange', notify)
  return () => document.removeEventListener('visibilitychange', notify)
}

interface NightSkyProps {
  /** Kosong di halaman blog: bulannya redup dan kolom teksnya bebas bintang. */
  section?: SectionId
  theme: Theme
  reducedMotion: boolean
}

/** Latar malam seorang developer: bulan tembaga yang redup, kabut tipis, dan rasi bintang dari riwayat commit. */
export function NightSky({ section, theme, reducedMotion }: NightSkyProps) {
  const glow = useRef<HTMLCanvasElement>(null)
  const moon = useRef<HTMLCanvasElement>(null)
  const highMist = useRef<HTMLCanvasElement>(null)
  const lowMist = useRef<HTMLCanvasElement>(null)
  const hidden = useSyncExternalStore(subscribeVisibility, () => document.hidden, () => false)

  useLayoutEffect(() => {
    if (glow.current) paintGlow(glow.current, theme)
  }, [theme])
  // Bagian yang lebih berat menunggu sampai teks halaman tampil; bulannya muncul perlahan sesudahnya.
  useEffect(() => {
    if (moon.current) paintMoon(moon.current, theme)
    if (highMist.current) paintMist(highMist.current, theme, 1907)
    if (lowMist.current) paintMist(lowMist.current, theme, 5501)
  }, [theme])

  return (
    <div className="night-sky" aria-hidden="true" data-section={section} data-still={reducedMotion || hidden || undefined}>
      <svg className="night-sky-stars">
        {STARS.map(({ x, y, radius, opacity }, index) => (
          <circle
            key={index}
            className={y < 52 ? 'night-sky-wide' : undefined}
            cx={`${x}%`}
            cy={`${y}%`}
            r={radius}
            opacity={opacity}
          />
        ))}
        {GLYPHS.map(({ text, x, y, size, opacity, mobile }, index) => (
          <text
            key={index}
            className={mobile ? undefined : 'night-sky-wide'}
            x={`${x}%`}
            y={`${y}%`}
            fontSize={size}
            opacity={opacity}
          >
            {text}
          </text>
        ))}
      </svg>
      <div className="night-sky-moon">
        <canvas ref={glow} className="night-sky-glow" />
        <canvas ref={moon} className="night-sky-disc" />
      </div>
      <Constellation graph={TALL_GRAPH} className="night-sky-wide" />
      <Constellation graph={SMALL_GRAPH} className="night-sky-small" />
      <canvas ref={highMist} className="night-sky-mist night-sky-mist-high" />
      <canvas ref={lowMist} className="night-sky-mist night-sky-mist-low" />
    </div>
  )
}
