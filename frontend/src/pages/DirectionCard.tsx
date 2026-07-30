import { motion } from 'framer-motion'
import {
  BookOpen,
  Camera,
  Compass,
  Cpu,
  FlaskConical,
  Palette,
  PenTool,
  Rocket,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

// Keyed by `code`, per CLAUDE.md rule 1 — never key directory UI off the
// editable display name. An admin-added direction with no mapped code just
// falls back to Compass rather than breaking.
const DIRECTION_ICON: Record<string, LucideIcon> = {
  'kasbiy-tanlovlar': Wrench,
  'fan-talim': FlaskConical,
  startaplar: Rocket,
  sanat: Palette,
  sport: Trophy,
  'ay-ti-va-innovatsiya': Cpu,
  'kitobxonlik-va-intellektual-oyinlar': BookOpen,
  'dizayn-va-arxitektura': PenTool,
  'harbiy-tayyorgarlik': Shield,
  'jamoatchilik-va-yetakchilik': Users,
  'jurnalistika-va-multimedia': Camera,
  'boshqa-yonalish': Sparkles,
}

// No real photography/illustration exists for these yet (flagged back to
// the user) — a deterministic per-code gradient stands in instead of an
// actual placeholder image, so the grid isn't flat but nothing here reads
// as a real asset that could be mistaken for final art.
const GRADIENTS = [
  'from-brand-600 to-brand-900',
  'from-brand-500 to-brand-800',
  'from-brand-700 to-navy',
  'from-brand-400 to-brand-700',
  'from-brand-800 to-navy',
  'from-brand-600 via-brand-700 to-brand-900',
]

function hashCode(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0
  return hash
}

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.04 },
  }),
}

interface DirectionCardProps {
  code: string
  name: string
  index: number
}

export function DirectionCard({ code, name, index }: DirectionCardProps) {
  const Icon = DIRECTION_ICON[code] ?? Compass
  const gradient = GRADIENTS[hashCode(code) % GRADIENTS.length]

  return (
    <motion.div custom={index} initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-40px' }} variants={fadeUp}>
      <motion.div
        whileHover={{ y: -6, scale: 1.02 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="group h-full overflow-hidden rounded-2xl border border-brand-200/60 bg-white shadow-sm shadow-brand-950/[0.04] transition-shadow duration-300 hover:shadow-xl hover:shadow-brand-900/20"
      >
        <div
          className={`flex h-28 items-center justify-center bg-gradient-to-br transition-[filter] duration-300 group-hover:brightness-110 ${gradient}`}
        >
          <Icon
            className="h-10 w-10 text-white/90 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
            strokeWidth={1.5}
          />
        </div>
        <div className="p-4 text-center">
          <span className="font-medium text-navy">{name}</span>
        </div>
      </motion.div>
    </motion.div>
  )
}
