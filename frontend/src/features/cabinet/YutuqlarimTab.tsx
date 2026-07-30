import { Fragment } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Award } from 'lucide-react'
import { Badge, Card, EmptyState, PageSpinner } from '../../components/ui'
import { getMyApplicationHistory } from '../../api/applications'
import { formatDateTime } from '../../lib/formatters'
import { APPLICATION_STATUS_TONE } from '../../lib/status'
import type { Application } from '../../api/types'

/** A student can submit more than one anketa (rule 3) — this lists every
 * past submission, newest first, not just whichever one is currently open
 * for editing in the Anketa tab. */
export function YutuqlarimTab() {
  const { data: applications, isLoading } = useQuery({
    queryKey: ['myApplicationHistory'],
    queryFn: getMyApplicationHistory,
  })

  if (isLoading) return <PageSpinner />

  if (!applications || applications.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Award className="h-8 w-8" />}
          title="Hozircha yuborilgan anketa yo'q"
          description="Anketa yuborilgach, yutuqlaringiz shu yerda ko'rinadi."
        />
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {applications.map((application) => (
        <ApplicationCard key={application.id} application={application} />
      ))}
    </div>
  )
}

function ApplicationCard({ application }: { application: Application }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <Card className="overflow-x-auto">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-navy">Mening yutuqlarim — {application.academic_year}</h2>
          <Badge tone={APPLICATION_STATUS_TONE[application.status]}>{application.status_display}</Badge>
        </div>

        {application.submitted_at && (
          <p className="mb-4 text-xs text-slate-400">Yuborilgan: {formatDateTime(application.submitted_at)}</p>
        )}

        {application.achievements.length === 0 ? (
          <EmptyState icon={<Award className="h-8 w-8" />} title="Hozircha yutuqlar yo'q" />
        ) : (
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Yo'nalish</th>
                <th className="py-2 pr-4 font-medium">Soha</th>
                <th className="py-2 pr-4 font-medium">Daraja</th>
                <th className="py-2 pr-4 font-medium">Natija</th>
                <th className="py-2 pr-4 font-medium">Holat</th>
              </tr>
            </thead>
            <tbody>
              {application.achievements.map((a) => (
                <Fragment key={a.id}>
                  <tr className={a.review_note ? '' : 'border-b border-slate-100 last:border-0'}>
                    <td className="py-3 pr-4">{a.direction_name}</td>
                    <td className="py-3 pr-4">{a.field_name}</td>
                    <td className="py-3 pr-4">{a.level_name}</td>
                    <td className="py-3 pr-4">{a.result_name}</td>
                    <td className="py-3 pr-4">
                      <Badge tone={APPLICATION_STATUS_TONE[application.status]}>{application.status_display}</Badge>
                    </td>
                  </tr>
                  {a.review_note && (
                    <tr className="border-b border-slate-100 last:border-0">
                      <td colSpan={5} className="pb-3 pr-4">
                        <div className="rounded-lg bg-amber-50 p-2 text-xs text-amber-700">
                          <span className="font-medium">Ushbu yutuq bo'yicha izoh:</span> {a.review_note}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}

        {application.review_comment && (
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            <span className="font-medium">Mas'ul xodim izohi:</span> {application.review_comment}
          </div>
        )}
      </Card>
    </motion.div>
  )
}
