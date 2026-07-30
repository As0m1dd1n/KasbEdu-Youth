import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { ChevronDown, Sparkles } from 'lucide-react'
import { Button } from '../components/ui'
import { getDirections } from '../api/directories'
import { prefersHeavyVisuals } from '../lib/deviceCapability'
import { DirectionCard } from './DirectionCard'

// The WebGL scene pulls in `three` — keep it out of the main bundle and off
// the network entirely for the reduced-motion / save-data / slow-connection
// visitors that `prefersHeavyVisuals` screens out below.
const HeroScene = lazy(() => import('../components/HeroScene').then((m) => ({ default: m.HeroScene })))

const HEADLINE = "Iqtidorli Yoshlar"

const headlineContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.035, delayChildren: 0.15 } },
}

const headlineChar = {
  hidden: { opacity: 0, y: 40, rotateX: -50 },
  visible: { opacity: 1, y: 0, rotateX: 0, transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] as const } },
}

export default function Landing() {
  const { data: directions } = useQuery({ queryKey: ['directions'], queryFn: getDirections })
  const reducedMotion = useReducedMotion()
  const [heavyVisuals, setHeavyVisuals] = useState(false)
  useEffect(() => setHeavyVisuals(prefersHeavyVisuals()), [])

  const heroRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -80])
  const contentOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0])
  const sceneY = useTransform(scrollYProgress, [0, 1], [0, -30])
  const cueOpacity = useTransform(scrollYProgress, [0, 0.15], [1, 0])

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <span className="flex items-center gap-2 text-lg font-bold text-navy">
            <Sparkles className="h-5 w-5 text-blue" />
            Iqtidorli Yoshlar
          </span>
          <nav className="hidden items-center gap-6 text-sm font-medium text-navy sm:flex">
            <a href="#about" className="hover:text-blue">
              About
            </a>
            <a href="#yonalishlar" className="hover:text-blue">
              Yo'nalishlar
            </a>
          </nav>
          <Link to="/auth">
            <Button>Kirish</Button>
          </Link>
        </div>
      </header>

      <section
        id="about"
        ref={heroRef}
        className="grain relative flex min-h-[92vh] flex-col items-center justify-center overflow-hidden bg-navy px-4 text-center text-white"
      >
        <motion.div className="pointer-events-none absolute inset-0" style={{ y: sceneY }}>
          {heavyVisuals ? (
            <Suspense fallback={<StaticGradient />}>
              <HeroScene className="h-full w-full" />
            </Suspense>
          ) : (
            <StaticGradient />
          )}
        </motion.div>

        <motion.div className="relative mx-auto max-w-3xl" style={{ y: contentY, opacity: contentOpacity }}>
          {reducedMotion ? (
            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">{HEADLINE}</h1>
          ) : (
            <motion.h1
              variants={headlineContainer}
              initial="hidden"
              animate="visible"
              style={{ perspective: 600 }}
              className="text-4xl font-bold tracking-tight sm:text-6xl"
            >
              {HEADLINE.split('').map((char, i) => (
                <motion.span key={i} variants={headlineChar} className="inline-block">
                  {char === ' ' ? ' ' : char}
                </motion.span>
              ))}
            </motion.h1>
          )}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.9 }}
            className="mt-5 text-base text-white/80 sm:text-lg"
          >
            Texnikum talabalarining yutuqlarini qayd etish va "iqtidorli yoshlar" bazasiga kiritish
            uchun yagona milliy platforma. Yutuqlaringizni yuboring, mas'ul xodim tasdiqlasin.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.0 }}
          >
            <Link to="/auth" className="mt-9 inline-block">
              <Button variant="secondary">Boshlash</Button>
            </Link>
          </motion.div>
        </motion.div>

        <motion.a
          href="#yonalishlar"
          style={{ opacity: cueOpacity }}
          className="absolute bottom-8 flex flex-col items-center gap-1 text-xs text-white/60"
        >
          Pastga
          <motion.span animate={{ y: [0, 6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}>
            <ChevronDown className="h-4 w-4" />
          </motion.span>
        </motion.a>
      </section>

      <section id="yonalishlar" className="flex-1 px-4 py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="mb-8 text-center text-2xl font-bold text-navy">
            {(directions ?? []).length} ta yo'nalish
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {(directions ?? []).map((direction, i) => (
              <DirectionCard key={direction.id} code={direction.code} name={direction.name_uz} index={i} />
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
        Kasbiy ta'lim agentligi &copy; {new Date().getFullYear()}
      </footer>
    </div>
  )
}

/** Shown while the WebGL scene loads, and in place of it entirely for
 * reduced-motion / save-data / slow-connection visitors. */
function StaticGradient() {
  return (
    <div className="h-full w-full bg-[radial-gradient(circle_at_30%_20%,var(--color-brand-700),var(--color-navy)_70%)]">
      <motion.div
        className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue/30 blur-3xl"
        animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -bottom-40 -right-20 h-104 w-104 rounded-full bg-blue/20 blur-3xl"
        animate={{ x: [0, -30, 0], y: [0, -20, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  )
}
