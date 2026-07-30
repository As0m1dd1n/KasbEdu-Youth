import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Award, MapPinned } from 'lucide-react'
import { Card, PageSpinner, StatCard } from '../../components/ui'
import { getDirectoryStats } from '../../api/reports'
import type { DirectoryStatsAchievement } from '../../api/types'
import { UzbekistanMap } from './UzbekistanMap'

const SELECT_CLASS =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue focus:ring-2 focus:ring-blue/30 disabled:cursor-not-allowed disabled:bg-slate-100'

function matches(a: DirectoryStatsAchievement, direction: string, field: string, certificate: string, levels: Set<string>, results: Set<string>) {
  if (direction && a.direction !== direction) return false
  if (field && a.field !== field) return false
  if (certificate && a.certificate !== certificate) return false
  if (!levels.has(a.level)) return false
  if (!results.has(a.result)) return false
  return true
}

export function DirectoryMapSection() {
  const statsQuery = useQuery({ queryKey: ['directoryStats'], queryFn: getDirectoryStats })

  const [direction, setDirection] = useState('')
  const [field, setField] = useState('')
  const [certificate, setCertificate] = useState('')
  const [selectedLevels, setSelectedLevels] = useState<Set<string> | null>(null)
  const [selectedResults, setSelectedResults] = useState<Set<string> | null>(null)

  const data = statsQuery.data

  const levels = useMemo(() => data?.levels ?? [], [data])
  const results = useMemo(() => data?.results ?? [], [data])
  const activeLevels = useMemo(() => selectedLevels ?? new Set(levels.map((l) => l.code)), [selectedLevels, levels])
  const activeResults = useMemo(() => selectedResults ?? new Set(results.map((r) => r.code)), [selectedResults, results])

  const fieldsForDirection = useMemo(() => {
    if (!data) return []
    return direction ? data.fields.filter((f) => f.direction === direction) : data.fields
  }, [data, direction])

  const certsForField = useMemo(() => {
    if (!data || !field) return []
    return data.certificates.filter((c) => c.field === field)
  }, [data, field])

  const { counts, total } = useMemo(() => {
    const counts: Record<string, number> = {}
    if (!data) return { counts, total: 0 }
    for (const r of data.regions) counts[r.soato] = 0
    let total = 0
    for (const a of data.achievements) {
      if (matches(a, direction, field, certificate, activeLevels, activeResults)) {
        counts[a.region] = (counts[a.region] ?? 0) + 1
        total++
      }
    }
    return { counts, total }
  }, [data, direction, field, certificate, activeLevels, activeResults])

  const rankedRegions = useMemo(() => {
    if (!data) return []
    return data.regions.map((r) => ({ name: r.name, count: counts[r.soato] ?? 0 })).sort((a, b) => b.count - a.count)
  }, [data, counts])

  function toggle(set: Set<string> | null, allCodes: string[], code: string, setter: (s: Set<string>) => void) {
    const current = set ?? new Set(allCodes)
    const next = new Set(current)
    if (next.has(code)) next.delete(code)
    else next.add(code)
    setter(next)
  }

  if (statsQuery.isLoading) return <PageSpinner />
  if (!data) return null

  const directionName = data.directions.find((d) => d.code === direction)?.name
  const fieldName = data.fields.find((f) => f.code === field)?.name
  const certName = data.certificates.find((c) => c.code === certificate)?.name
  const filterLabel = [directionName, fieldName, certName].filter(Boolean).join(' → ') || "Barcha yo'nalishlar"

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Jami iqtidorli talabalar" value={data.total_students} icon={<Award className="h-5 w-5" />} />
        <StatCard label="Hududlar" value={data.regions.length} icon={<MapPinned className="h-5 w-5" />} tone="blue" />
        <StatCard label="Sertifikatlar" value={data.certificates.length} icon={<Award className="h-5 w-5" />} tone="green" />
      </div>

      <Card>
        <h2 className="mb-1 font-bold text-navy">Yo'nalish, soha va sertifikat bo'yicha xarita</h2>
        <p className="mb-4 text-sm text-slate-500">
          Filtrlang — masalan "Fan-ta'lim → Ingliz tili → IELTS" — va har bir hududda nechta mos yutuq borligini xaritada ko'ring.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            className={SELECT_CLASS}
            value={direction}
            onChange={(e) => {
              setDirection(e.target.value)
              setField('')
              setCertificate('')
            }}
          >
            <option value="">Barcha yo'nalishlar</option>
            {data.directions.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            className={SELECT_CLASS}
            value={field}
            disabled={fieldsForDirection.length === 0}
            onChange={(e) => {
              setField(e.target.value)
              setCertificate('')
            }}
          >
            <option value="">Barcha sohalar</option>
            {fieldsForDirection.map((f) => (
              <option key={f.code} value={f.code}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            className={SELECT_CLASS}
            value={certificate}
            disabled={!field || certsForField.length === 0}
            onChange={(e) => setCertificate(e.target.value)}
          >
            <option value="">{field ? (certsForField.length ? 'Barcha sertifikatlar' : "Bu sohada sertifikat yo'q") : 'Avval soha tanlang'}</option>
            {certsForField.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Daraja</div>
            <div className="flex flex-wrap gap-1.5">
              {levels.map((l) => {
                const checked = activeLevels.has(l.code)
                return (
                  <button
                    key={l.code}
                    onClick={() =>
                      toggle(
                        selectedLevels,
                        levels.map((x) => x.code),
                        l.code,
                        setSelectedLevels,
                      )
                    }
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      checked ? 'border-blue bg-blue/10 text-navy' : 'border-slate-200 bg-white text-slate-400'
                    }`}
                  >
                    {l.name}
                  </button>
                )
              })}
            </div>
          </div>
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Natija</div>
            <div className="flex flex-wrap gap-1.5">
              {results.map((r) => {
                const checked = activeResults.has(r.code)
                return (
                  <button
                    key={r.code}
                    onClick={() =>
                      toggle(
                        selectedResults,
                        results.map((x) => x.code),
                        r.code,
                        setSelectedResults,
                      )
                    }
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      checked ? 'border-blue bg-blue/10 text-navy' : 'border-slate-200 bg-white text-slate-400'
                    }`}
                  >
                    {r.name}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-navy">{total.toLocaleString('uz-UZ')} ta yutuq</span>
              <span className="text-xs text-slate-400">
                Filtr: <strong className="text-slate-600">{filterLabel}</strong>
              </span>
            </div>
            <UzbekistanMap counts={counts} />
          </div>

          <div className="max-h-[420px] overflow-y-auto pr-1">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Hududlar bo'yicha ro'yxat</div>
            <ul className="flex flex-col divide-y divide-slate-100 text-sm">
              {rankedRegions.map((r) => (
                <li key={r.name} className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">{r.name}</span>
                  <span className={`font-semibold ${r.count === 0 ? 'text-slate-300' : 'text-navy'}`}>{r.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </div>
  )
}
