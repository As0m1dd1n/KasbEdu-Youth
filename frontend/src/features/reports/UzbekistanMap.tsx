import { useMemo, useState } from 'react'
import { REGION_SHAPES, UZ_MAP_VIEWBOX } from './uzbekistanMapData'

// Sequential ramp, light to dark — magnitude only, never identity, per the
// app's existing brand scale (index.css `--color-brand-*`).
const FILL_STEPS = [
  'var(--color-brand-100)',
  'var(--color-brand-200)',
  'var(--color-brand-400)',
  'var(--color-brand-600)',
  'var(--color-brand-800)',
]
const EMPTY_FILL = '#e2e8f0' // slate-200 — "no match", not the low end of the ramp

function fillFor(count: number, max: number): string {
  if (count <= 0) return EMPTY_FILL
  if (max <= 0) return FILL_STEPS[0]
  const step = Math.min(FILL_STEPS.length - 1, Math.floor((count / max) * FILL_STEPS.length))
  return FILL_STEPS[step]
}

interface UzbekistanMapProps {
  /** soato_code -> matching count for the current filter */
  counts: Record<string, number>
}

export function UzbekistanMap({ counts }: UzbekistanMapProps) {
  const [hovered, setHovered] = useState<string | null>(null)
  const max = useMemo(() => Math.max(0, ...Object.values(counts)), [counts])

  return (
    <svg viewBox={UZ_MAP_VIEWBOX} className="h-auto w-full" role="img" aria-label="O'zbekiston viloyatlari xaritasi">
      <g>
        {REGION_SHAPES.map((region) => {
          const count = counts[region.soatoCode] ?? 0
          const isHovered = hovered === region.soatoCode
          return (
            <path
              key={region.soatoCode}
              d={region.d}
              fill={fillFor(count, max)}
              stroke="#ffffff"
              strokeWidth={isHovered ? 1.6 : 0.7}
              className="cursor-default transition-[stroke-width] duration-100"
              onMouseEnter={() => setHovered(region.soatoCode)}
              onMouseLeave={() => setHovered((h) => (h === region.soatoCode ? null : h))}
            >
              <title>
                {region.name}: {count.toLocaleString('uz-UZ')} ta
              </title>
            </path>
          )
        })}
      </g>
      <g>
        {REGION_SHAPES.map((region) => {
          const count = counts[region.soatoCode] ?? 0
          const label = count.toLocaleString('uz-UZ')
          const width = Math.max(22, label.length * 8.5 + 12)
          const isHovered = hovered === region.soatoCode
          return (
            <g
              key={`label-${region.soatoCode}`}
              transform={`translate(${region.labelX - width / 2} ${region.labelY - 9})`}
              className="pointer-events-none"
            >
              <rect
                width={width}
                height={18}
                rx={9}
                fill={isHovered ? '#1F3864' : 'rgba(31,56,100,0.85)'}
                stroke="rgba(255,255,255,0.6)"
                strokeWidth={0.5}
              />
              <text x={width / 2} y={9} textAnchor="middle" dominantBaseline="central" fontSize={10.5} fontWeight={600} fill="#ffffff">
                {label}
              </text>
            </g>
          )
        })}
      </g>
    </svg>
  )
}
