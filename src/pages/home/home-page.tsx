import { lazy, Suspense, useCallback, useState } from 'react'
import { Cursor } from '@/components/cursor/cursor'
import { Footer } from '@/components/layout/footer/footer'
import { Header } from '@/components/layout/header/header'
import { NightSky } from '@/components/background/night-sky'
import { Particles } from '@/components/background/particles'
import { SceneBoundary } from '@/scene/scene-boundary'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useTheme } from '@/hooks/use-theme'
import { CONTACT_IDLE } from '@/stores/contact-cue'
import { NIGHT_BACKGROUND } from '@/config/theme'
import { supportsScene } from '@/utils/supports-scene'
import { Contact } from './contact/contact'
import { Experience } from './experience/experience'
import { Hero } from './hero/hero'
import { Projects } from './projects/projects'
import { Skills } from './skills/skills'
import { useActiveSkill } from './skills/use-active-skill'
import { useHashLanding } from './hooks/use-hash-landing'
import { useSectionViews } from './hooks/use-section-views'
import { useSmoothScroll } from './hooks/use-smooth-scroll'

// Three.js cukup besar, jadi dimuat terpisah setelah halaman tampil.
const Scene = lazy(() => import('@/scene'))

export function HomePage() {
  const [projectIndex, setProjectIndex] = useState(0)
  const [experienceIndex, setExperienceIndex] = useState(0)
  const [contactCue, setContactCue] = useState(CONTACT_IDLE)
  const [sceneEnabled, setSceneEnabled] = useState(supportsScene)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  useHashLanding()
  useSmoothScroll(!reducedMotion)
  const section = useSectionViews(!reducedMotion)
  const { activeSkillId, skillLayer, changeSkillLayer, listSkill, pointSkill } = useActiveSkill(section)
  const [theme, toggleTheme] = useTheme()

  const disableScene = useCallback(() => setSceneEnabled(false), [])

  return (
    <>
      {NIGHT_BACKGROUND === 'moon' ? (
        <NightSky section={section} theme={theme} reducedMotion={reducedMotion} />
      ) : (
        <Particles theme={theme} reducedMotion={reducedMotion} />
      )}
      {sceneEnabled && (
        <div className="fixed inset-0 z-0" aria-hidden="true">
          <SceneBoundary onError={disableScene}>
            <Suspense fallback={null}>
              <Scene
                section={section}
                theme={theme}
                activeSkillId={activeSkillId}
                onActiveSkillChange={pointSkill}
                skillLayer={skillLayer}
                projectIndex={projectIndex}
                experienceIndex={experienceIndex}
                contactCue={contactCue}
                reducedMotion={reducedMotion}
                onError={disableScene}
              />
            </Suspense>
          </SceneBoundary>
        </div>
      )}
      <Header place={section} theme={theme} onToggleTheme={toggleTheme} reducedMotion={reducedMotion} />
      <main data-scene={sceneEnabled || undefined} className="relative z-10">
        <Hero />
        <Experience reducedMotion={reducedMotion} onExperienceChange={setExperienceIndex} />
        <Skills
          activeSkillId={activeSkillId}
          onActiveSkillChange={listSkill}
          skillLayer={skillLayer}
          onSkillLayerChange={changeSkillLayer}
          sceneEnabled={sceneEnabled}
          reducedMotion={reducedMotion}
        />
        <Projects projectIndex={projectIndex} onProjectChange={setProjectIndex} reducedMotion={reducedMotion} />
        <Contact reducedMotion={reducedMotion} onCueChange={setContactCue} />
      </main>
      <Footer reducedMotion={reducedMotion} />
      <Cursor theme={theme} reducedMotion={reducedMotion} />
    </>
  )
}
