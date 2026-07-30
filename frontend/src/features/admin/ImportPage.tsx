import { useRef, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { CheckCircle2, KeyRound, Upload, XCircle } from 'lucide-react'
import { Button, Card, EmptyState, useToast } from '../../components/ui'
import { getImportBatches, importStudents } from '../../api/admin'
import { formatDateTime } from '../../lib/formatters'

export default function ImportPage() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [credentials, setCredentials] = useState<{ external_id: string; login: string; password: string }[] | null>(null)

  const batchesQuery = useQuery({ queryKey: ['importBatches'], queryFn: getImportBatches })

  const importMutation = useMutation({
    mutationFn: (file: File) => importStudents(file),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['importBatches'] })
      setCredentials(res.credentials)
      toast.show(`${res.batch.rows_created} yaratildi, ${res.batch.rows_updated} yangilandi`)
    },
    onError: () => toast.show('Import muvaffaqiyatsiz tugadi', 'error'),
  })

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) importMutation.mutate(file)
    e.target.value = ''
  }

  const batches = Array.isArray(batchesQuery.data) ? batchesQuery.data : batchesQuery.data?.results ?? []

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Talabalarni import qilish</h1>
        <p className="text-sm text-slate-500">XLSX fayl orqali yangi talabalar qo'shiladi yoki mavjudlari yangilanadi.</p>
      </div>

      <Card className="flex flex-col items-center gap-4 border-dashed py-10 text-center">
        <Upload className="h-10 w-10 text-blue" />
        <div>
          <p className="font-medium text-slate-700">XLSX faylni tanlang</p>
          <p className="text-sm text-slate-400">Ustunlar: ID, Familiya, Ism, Sharif, Texnikum kodi, Kursi, SOATO kodlari...</p>
        </div>
        <input ref={fileInputRef} type="file" accept=".xlsx" className="hidden" onChange={handleFileChange} />
        <Button onClick={() => fileInputRef.current?.click()} disabled={importMutation.isPending}>
          {importMutation.isPending ? 'Yuklanmoqda...' : 'Fayl tanlash'}
        </Button>
      </Card>

      {credentials && credentials.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card>
            <div className="mb-3 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-blue" />
              <h2 className="font-bold text-navy">Yangi hisoblar (bir martalik parollar)</h2>
            </div>
            <p className="mb-3 text-xs text-amber-600">Bu parollar faqat hozir ko'rsatiladi — saqlab qo'ying.</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[400px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">ID</th>
                    <th className="py-2 pr-4 font-medium">Login</th>
                    <th className="py-2 pr-4 font-medium">Parol</th>
                  </tr>
                </thead>
                <tbody>
                  {credentials.map((c) => (
                    <tr key={c.external_id} className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50">
                      <td className="py-2 pr-4">{c.external_id}</td>
                      <td className="py-2 pr-4 font-mono">{c.login}</td>
                      <td className="py-2 pr-4 font-mono">{c.password}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </motion.div>
      )}

      <Card>
        <h2 className="mb-3 font-bold text-navy">Import tarixi</h2>
        {batches.length === 0 ? (
          <EmptyState title="Hozircha import qilinmagan" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">Sana</th>
                  <th className="py-2 pr-4 font-medium">Jami</th>
                  <th className="py-2 pr-4 font-medium">Yaratildi</th>
                  <th className="py-2 pr-4 font-medium">Yangilandi</th>
                  <th className="py-2 pr-4 font-medium">Xatolik</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((batch) => (
                  <tr key={batch.id} className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50">
                    <td className="py-2 pr-4">{formatDateTime(batch.started_at)}</td>
                    <td className="py-2 pr-4">{batch.rows_total}</td>
                    <td className="py-2 pr-4 text-green-700">{batch.rows_created}</td>
                    <td className="py-2 pr-4 text-blue">{batch.rows_updated}</td>
                    <td className="py-2 pr-4">
                      {batch.rows_failed > 0 ? (
                        <span className="flex items-center gap-1 text-red-600">
                          <XCircle className="h-3.5 w-3.5" /> {batch.rows_failed}
                        </span>
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
