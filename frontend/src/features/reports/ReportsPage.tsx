import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { motion } from 'framer-motion'
import { Award, ChevronLeft, ChevronRight, Download, TrendingUp, Users } from 'lucide-react'
import { Button, Card, PageSpinner, StatCard, useToast } from '../../components/ui'
import { downloadFile } from '../../api/client'
import { createExport, exportDownloadUrl, getDynamics, getExportStatus, getLevels as getLevelsReport, getMatrix, getSummary } from '../../api/reports'
import { DirectoryMapSection } from './DirectoryMapSection'

const COLORS = ['#1F3864', '#2E74B5', '#5B9BD5', '#8FAADC', '#B4C7E7', '#2E7D32', '#F9A825']

async function pollExport(id: number): Promise<void> {
  for (let i = 0; i < 30; i++) {
    const res = await getExportStatus(id)
    if (res.status === 'DONE') return
    if (res.status === 'FAILED') throw new Error('Eksport muvaffaqiyatsiz')
    await new Promise((r) => setTimeout(r, 800))
  }
  throw new Error('Eksport vaqti tugadi')
}

const CURRENT_YEAR = new Date().getFullYear()

export default function ReportsPage() {
  const [year, setYear] = useState(CURRENT_YEAR)
  const toast = useToast()
  const [exporting, setExporting] = useState<string | null>(null)

  const summaryQuery = useQuery({ queryKey: ['reportSummary', year], queryFn: () => getSummary(year) })
  const matrixQuery = useQuery({ queryKey: ['reportMatrix', year], queryFn: () => getMatrix(year) })
  const levelsQuery = useQuery({ queryKey: ['reportLevels', year], queryFn: () => getLevelsReport(year) })
  const dynamicsQuery = useQuery({
    queryKey: ['reportDynamics', year],
    queryFn: () => getDynamics([year - 1, year]),
  })

  async function handleExport(type: 'summary' | 'matrix' | 'levels', label: string) {
    setExporting(type)
    try {
      const { id } = await createExport(type, year)
      await pollExport(id)
      await downloadFile(exportDownloadUrl(id), `${type}-${year}.xlsx`)
      toast.show(`${label} XLSX yuklab olindi`)
    } catch {
      toast.show('Eksportda xatolik yuz berdi', 'error')
    } finally {
      setExporting(null)
    }
  }

  const barData = summaryQuery.data?.by_direction.map((d) => ({ name: d.direction, soni: d.count })) ?? []

  const levelsBarData =
    levelsQuery.data?.levels.map((row) => {
      const entry: Record<string, string | number> = { name: row.level }
      levelsQuery.data!.results.forEach((r, i) => (entry[r] = row.values[i]))
      return entry
    }) ?? []

  const dynamicsLineData =
    dynamicsQuery.data?.years.map((y) => ({
      year: y.academic_year,
      jami: y.total,
    })) ?? []

  // Only ever a real prior-year comparison — never fabricated.
  const prevYearTotal = dynamicsQuery.data?.years.find((y) => y.academic_year === year - 1)?.total
  const currentYearTotal = dynamicsQuery.data?.years.find((y) => y.academic_year === year)?.total
  const totalDelta =
    prevYearTotal && currentYearTotal != null
      ? Math.round(((currentYearTotal - prevYearTotal) / prevYearTotal) * 100)
      : undefined

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Hisobotlar</h1>
          <p className="text-sm text-slate-500">respublika bo'yicha</p>
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white p-1">
          <button
            onClick={() => setYear((y) => y - 1)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-brand-50 hover:text-navy"
            aria-label="Oldingi yil"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2 text-sm font-medium text-navy">{year}-o'quv yili</span>
          <button
            onClick={() => setYear((y) => y + 1)}
            disabled={year >= CURRENT_YEAR}
            className="rounded-md p-1.5 text-slate-500 hover:bg-brand-50 hover:text-navy disabled:opacity-30 disabled:hover:bg-transparent"
            aria-label="Keyingi yil"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!summaryQuery.data ? (
        <PageSpinner />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              label="Jami iqtidorli yoshlar"
              value={summaryQuery.data.total}
              icon={<Users className="h-5 w-5" />}
              delta={totalDelta != null ? { percent: totalDelta, caption: `${year - 1}-yilga nisbatan` } : undefined}
            />
            <StatCard
              label="O'sish (improved)"
              value={dynamicsQuery.data?.progression.improved ?? '—'}
              icon={<TrendingUp className="h-5 w-5" />}
              tone="green"
            />
            <StatCard label="Yo'nalishlar soni" value={summaryQuery.data.by_direction.length} icon={<Award className="h-5 w-5" />} tone="blue" />
          </div>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-navy">Yo'nalish bo'yicha taqsimot</h2>
              <Button variant="ghost" className="flex items-center gap-1.5 text-xs" onClick={() => handleExport('summary', 'Umumiy ro\'yxat')} disabled={exporting === 'summary'}>
                <Download className="h-3.5 w-3.5" /> XLSX
              </Button>
            </div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ left: 0, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-20} textAnchor="end" height={70} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="soni" fill="#2E74B5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>
          </Card>

          <Card className="overflow-x-auto">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-navy">Yo'nalish x hudud matritsasi</h2>
              <Button variant="ghost" className="flex items-center gap-1.5 text-xs" onClick={() => handleExport('matrix', 'Matritsa')} disabled={exporting === 'matrix'}>
                <Download className="h-3.5 w-3.5" /> XLSX
              </Button>
            </div>
            {matrixQuery.data && (
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Yo'nalish</th>
                    {matrixQuery.data.regions.map((r) => (
                      <th key={r} className="py-2 pr-4 font-medium">{r}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrixQuery.data.cells.map((row) => (
                    <tr key={row.direction} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-4 font-medium text-slate-700">{row.direction}</td>
                      {row.values.map((v, i) => (
                        <td key={i} className="py-2 pr-4">
                          <span
                            className="inline-flex h-7 w-7 items-center justify-center rounded"
                            style={{ backgroundColor: v > 0 ? `rgba(46,116,181,${Math.min(0.15 + v * 0.15, 0.9)})` : 'transparent' }}
                          >
                            {v}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-navy">Daraja va natija taqsimoti</h2>
              <Button variant="ghost" className="flex items-center gap-1.5 text-xs" onClick={() => handleExport('levels', 'Daraja')} disabled={exporting === 'levels'}>
                <Download className="h-3.5 w-3.5" /> XLSX
              </Button>
            </div>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={levelsBarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  {(levelsQuery.data?.results ?? []).map((r, i) => (
                    <Bar key={r} dataKey={r} stackId="a" fill={COLORS[i % COLORS.length]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <h2 className="mb-4 font-bold text-navy">Dinamika ({year - 1}—{year})</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dynamicsLineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="year" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="jami" stroke="#1F3864" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            {dynamicsQuery.data && (
              <div className="mt-4 flex gap-4 text-sm text-slate-500">
                <span>O'sgan: <strong className="text-green-600">{dynamicsQuery.data.progression.improved}</strong></span>
                <span>O'zgarmagan: <strong>{dynamicsQuery.data.progression.same}</strong></span>
                <span>Pasaygan: <strong className="text-red-600">{dynamicsQuery.data.progression.declined}</strong></span>
              </div>
            )}
          </Card>

          <DirectoryMapSection />
        </>
      )}
    </div>
  )
}
