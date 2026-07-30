import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ClipboardCheck, ClipboardList, FileText, Search, Send } from 'lucide-react'
import { Badge, Card, EmptyState, Input, Select, StatCard } from '../../components/ui'
import { getReviewQueue } from '../../api/applications'
import { formatDateTime } from '../../lib/formatters'
import { APPLICATION_STATUS_TONE } from '../../lib/status'
import { ApplicationDetailModal } from './ApplicationDetailModal'

const STATUS_OPTIONS = [
  { value: '', label: 'Barchasi' },
  { value: 'SUBMITTED', label: 'Yuborilgan' },
  { value: 'IN_REVIEW', label: "Ko'rib chiqilmoqda" },
  { value: 'RETURNED', label: 'Qaytarilgan' },
  { value: 'APPROVED', label: 'Tasdiqlangan' },
  { value: 'REJECTED', label: 'Rad etilgan' },
]

export default function ReviewPage() {
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const queueQuery = useQuery({
    queryKey: ['reviewQueue', status, q],
    queryFn: () => getReviewQueue({ status: status || undefined, q: q || undefined }),
  })

  const submittedCount = useQuery({
    queryKey: ['reviewQueue', 'SUBMITTED', 'count'],
    queryFn: () => getReviewQueue({ status: 'SUBMITTED' }),
  })
  const inReviewCount = useQuery({
    queryKey: ['reviewQueue', 'IN_REVIEW', 'count'],
    queryFn: () => getReviewQueue({ status: 'IN_REVIEW' }),
  })
  const approvedCount = useQuery({
    queryKey: ['reviewQueue', 'APPROVED', 'count'],
    queryFn: () => getReviewQueue({ status: 'APPROVED' }),
  })

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Anketalarni ko'rib chiqish</h1>
        <p className="text-sm text-slate-500">Talabalar yuborgan anketalarni tasdiqlang, rad eting yoki qaytaring.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Yuborilgan" value={submittedCount.data?.count ?? '—'} icon={<Send className="h-5 w-5" />} tone="blue" />
        <StatCard
          label="Ko'rib chiqilmoqda"
          value={inReviewCount.data?.count ?? '—'}
          icon={<ClipboardList className="h-5 w-5" />}
          tone="yellow"
        />
        <StatCard
          label="Tasdiqlangan"
          value={approvedCount.data?.count ?? '—'}
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone="green"
        />
      </div>

      <Card>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <Input placeholder="F.I.O bo'yicha qidirish" icon={<Search className="h-4 w-4" />} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="sm:w-56">
            <Select
              options={STATUS_OPTIONS.map((o) => o.label)}
              value={STATUS_OPTIONS.find((o) => o.value === status)?.label ?? 'Barchasi'}
              onChange={(e) => setStatus(STATUS_OPTIONS.find((o) => o.label === e.target.value)?.value ?? '')}
            />
          </div>
        </div>

        {queueQuery.data && queueQuery.data.results.length === 0 ? (
          <EmptyState icon={<ClipboardList className="h-8 w-8" />} title="Anketalar topilmadi" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">F.I.O</th>
                  <th className="py-2 pr-4 font-medium">Texnikum</th>
                  <th className="py-2 pr-4 font-medium">Kurs</th>
                  <th className="py-2 pr-4 font-medium">Yuborilgan</th>
                  <th className="py-2 pr-4 font-medium">Holat</th>
                  <th className="py-2 pr-4 font-medium">Hujjatlar</th>
                </tr>
              </thead>
              <tbody>
                {(queueQuery.data?.results ?? []).map((item, i) => (
                  <motion.tr
                    key={item.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    onClick={() => setSelectedId(item.id)}
                    className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50"
                  >
                    <td className="py-3 pr-4 font-medium text-slate-800">{item.student_name}</td>
                    <td className="py-3 pr-4 text-slate-600">{item.texnikum_name}</td>
                    <td className="py-3 pr-4 text-slate-600">{item.course}</td>
                    <td className="py-3 pr-4 text-slate-500">{formatDateTime(item.submitted_at)}</td>
                    <td className="py-3 pr-4">
                      <Badge tone={APPLICATION_STATUS_TONE[item.status]}>{item.status_display}</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <FileText className="h-3.5 w-3.5" />
                        {item.documents_count}
                      </span>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selectedId && <ApplicationDetailModal id={selectedId} onClose={() => setSelectedId(null)} />}
    </div>
  )
}
