import { useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'
import { Card, EmptyState, PageSpinner, StatCard } from '../../components/ui'
import { getAuditLog } from '../../api/audit'
import { formatDateTime } from '../../lib/formatters'

export default function AuditPage() {
  const { data, isLoading } = useQuery({ queryKey: ['auditLog'], queryFn: getAuditLog })

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Audit jurnali</h1>
        <p className="text-sm text-slate-500">Har bir muhim amal shu yerda qayd etiladi va o'chirilmaydi.</p>
      </div>

      {data && (
        <div className="max-w-xs">
          <StatCard label="Jami yozuvlar" value={data.count} icon={<ScrollText className="h-5 w-5" />} />
        </div>
      )}

      <Card className="overflow-x-auto">
        {isLoading ? (
          <PageSpinner />
        ) : !data || data.results.length === 0 ? (
          <EmptyState icon={<ScrollText className="h-8 w-8" />} title="Yozuvlar yo'q" />
        ) : (
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Vaqt</th>
                <th className="py-2 pr-4 font-medium">Foydalanuvchi</th>
                <th className="py-2 pr-4 font-medium">Amal</th>
                <th className="py-2 pr-4 font-medium">Obyekt</th>
                <th className="py-2 pr-4 font-medium">IP</th>
              </tr>
            </thead>
            <tbody>
              {data.results.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50">
                  <td className="py-2 pr-4 text-slate-500">{formatDateTime(entry.created_at)}</td>
                  <td className="py-2 pr-4">{entry.actor_login ?? '—'}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{entry.action}</td>
                  <td className="py-2 pr-4 text-slate-500">
                    {entry.object_type}#{entry.object_id}
                  </td>
                  <td className="py-2 pr-4 text-slate-400">{entry.ip ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}
