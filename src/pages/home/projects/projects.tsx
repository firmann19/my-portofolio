import { useEffect, useMemo, useRef, useState } from 'react'
import { SectionHeading } from '@/components/ui/section-heading'
import { projects, type Project } from '@/data/portfolio'
import { ProjectControls } from './project-controls'
import { ProjectDetails } from './project-details'
import { trackProjects } from './project-motion'
import { ProjectStage, type Shot } from './project-stage'
import { ProjectTabs } from './project-tabs'

const PANEL_ID = 'project-panel'
/** Isi semua proyek ditumpuk di sel yang sama, jadi tinggi jendela tidak berubah saat proyek berganti. */
const STACKED = 'col-start-1 row-start-1 min-w-0'

interface ProjectsProps {
  /** Disimpan di App supaya karakter 3D ikut bereaksi. */
  projectIndex: number
  onProjectChange: (index: number) => void
  reducedMotion: boolean
}

export function Projects({ projectIndex, onProjectChange, reducedMotion }: ProjectsProps) {
  const [screenIndex, setScreenIndex] = useState(0)
  const [phone, setPhone] = useState(false)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [announcement, setAnnouncement] = useState('')
  const preloaded = useRef(new Set<string>())
  const section = useRef<HTMLElement>(null)
  const frame = useRef<HTMLDivElement>(null)

  useEffect(() => (section.current && frame.current ? trackProjects(section.current, frame.current) : undefined), [])

  const project = projects[projectIndex]
  const screens = project.screens ?? []
  const screen = screens[screenIndex]
  const shot = useMemo<Shot | null>(() => {
    if (!screen) return null
    const phoneSrc = phone ? screen.phoneSrc : undefined
    return { src: phoneSrc ?? screen.src, alt: screen.alt, phone: Boolean(phoneSrc) }
  }, [screen, phone])

  const selectProject = (index: number) => {
    if (index === projectIndex) return
    setDirection(index > projectIndex ? 1 : -1)
    setScreenIndex(0)
    setAnnouncement('')
    onProjectChange(index)
  }

  const announce = (index: number, onPhone: boolean) =>
    setAnnouncement(`${screens[index].label}, screen ${index + 1} of ${screens.length}, ${onPhone ? 'phone' : 'desktop'} view`)

  const selectScreen = (index: number, towards: 1 | -1 = index > screenIndex ? 1 : -1) => {
    if (index === screenIndex) return
    setDirection(towards)
    setScreenIndex(index)
    preload(project, index + towards + screens.length)
    announce(index, phone)
  }

  const selectSize = (onPhone: boolean) => {
    if (onPhone === phone) return
    setDirection(onPhone ? 1 : -1)
    setPhone(onPhone)
    announce(screenIndex, onPhone)
  }

  const step = (towards: 1 | -1) => selectScreen((screenIndex + towards + screens.length) % screens.length, towards)

  /** Gambarnya panjang, jadi hanya yang kemungkinan dibuka berikutnya yang dimuat lebih dulu. */
  const preload = ({ screens: list = [] }: Project, index: number, onPhone = phone) => {
    const item = list[index % list.length]
    const src = (onPhone && item?.phoneSrc) || item?.src
    if (!src || preloaded.current.has(src)) return
    preloaded.current.add(src)
    new Image().src = src
  }
  const preloadNext = () => preload(project, screenIndex + 1)

  return (
    <section
      ref={section}
      id="projects"
      aria-labelledby="projects-title"
      className="page-frame section-view flex flex-col"
    >
      <SectionHeading id="projects-title" title="Projects" />
      {/* Kolom kanan dikosongkan untuk objek 3D; lebarnya dipakai juga oleh src/scene. */}
      <div className="my-auto pt-(--heading-space) md:w-3/4 lg:w-2/3">
        <div
          ref={frame}
          onPointerEnter={preloadNext}
          onPointerDown={preloadNext}
          onFocus={preloadNext}
          data-solid
          className="pointer-events-auto relative overflow-hidden rounded-2xl border border-line bg-card"
        >
          <ProjectTabs projects={projects} activeIndex={projectIndex} panelId={PANEL_ID} onSelect={selectProject} onIntent={(index) => preload(projects[index], 0)} />
          <div id={PANEL_ID} role="tabpanel" aria-labelledby={`project-tab-${project.id}`}>
            <ProjectStage
              shot={shot}
              direction={direction}
              canStep={screens.length > 1}
              reducedMotion={reducedMotion}
              onStep={step}
            />
            <div className="grid px-4 py-1 md:px-6 lg:px-8">
              {projects.map((item, index) => (
                <div key={item.id} className={`${STACKED} ${index === projectIndex ? '' : 'invisible'}`}>
                  <ProjectControls
                    screens={item.screens ?? []}
                    screenIndex={index === projectIndex ? screenIndex : 0}
                    phone={phone}
                    onScreenChange={selectScreen}
                    onPhoneChange={selectSize}
                    onScreenIntent={(next) => preload(item, next)}
                    onPhoneIntent={(value) => preload(item, screenIndex, value)}
                  />
                </div>
              ))}
            </div>
            <div className="grid border-t border-line px-4 pt-3 pb-5 md:px-6 lg:px-8">
              {projects.map((item, index) => (
                <div key={item.id} className={`${STACKED} ${index === projectIndex ? '' : 'invisible'}`}>
                  <ProjectDetails project={item} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>
    </section>
  )
}
