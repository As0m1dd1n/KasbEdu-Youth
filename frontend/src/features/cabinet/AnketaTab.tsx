import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, Eye, FileText, Plus, Send, Star, Trash2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, FileUpload, Select, Textarea, useToast } from '../../components/ui'
import { downloadFile, viewFile } from '../../api/client'
import {
  createAchievement,
  deleteAchievement,
  deleteDocument,
  documentDownloadUrl,
  submitMyApplication,
  uploadAchievementDocument,
  type AchievementInput,
} from '../../api/applications'
import { formatBytes } from '../../lib/formatters'
import { APPLICATION_STATUS_TONE } from '../../lib/status'
import type { Application, Direction, Level, Result } from '../../api/types'

interface AnketaTabProps {
  application: Application
  directions: Direction[]
  levels: Level[]
  results: Result[]
}

const EMPTY_FORM = {
  direction: '',
  field: '',
  level: '',
  result: '',
  title: '',
  event_year: '',
  note: '',
}

export function AnketaTab({ application, directions, levels, results }: AnketaTabProps) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const editable = application.status === 'DRAFT' || application.status === 'RETURNED'

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const spheres = useMemo(
    () => directions.find((d) => d.id === Number(form.direction))?.fields ?? [],
    [directions, form.direction],
  )

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['myApplication'] })
  }

  const createMutation = useMutation({
    mutationFn: (data: AchievementInput) => createAchievement(data),
    onSuccess: () => {
      invalidate()
      setForm(EMPTY_FORM)
      setShowForm(false)
      toast.show("Yutuq qo'shildi. Endi hujjat biriktiring.")
    },
    onError: () => toast.show("Yutuqni qo'shib bo'lmadi.", 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAchievement(id),
    onSuccess: () => {
      invalidate()
      toast.show("Yutuq o'chirildi")
    },
  })

  const uploadMutation = useMutation({
    mutationFn: ({ achievementId, file }: { achievementId: number; file: File }) =>
      uploadAchievementDocument(achievementId, file),
    onSuccess: () => {
      invalidate()
      toast.show('Hujjat yuklandi')
    },
    onError: () => toast.show('Hujjat yuklashda xatolik (faqat PDF, 10 MB gacha).', 'error'),
  })

  const deleteDocMutation = useMutation({
    mutationFn: (id: number) => deleteDocument(id),
    onSuccess: () => invalidate(),
  })

  const submitMutation = useMutation({
    mutationFn: submitMyApplication,
    onSuccess: () => {
      invalidate()
      toast.show('Anketa yuborildi!')
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : 'Anketani yuborib bo\'lmadi.'
      toast.show(message, 'error')
    },
  })

  function handleAddSubmit() {
    const nextErrors: Record<string, string> = {}
    if (!form.direction) nextErrors.direction = "Yo'nalishni tanlang"
    if (!form.field) nextErrors.field = 'Sohani tanlang'
    if (!form.level) nextErrors.level = 'Darajani tanlang'
    if (!form.result) nextErrors.result = 'Natijani tanlang'
    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    createMutation.mutate({
      direction: Number(form.direction),
      field: Number(form.field),
      level: Number(form.level),
      result: Number(form.result),
      title: form.title || undefined,
      event_year: form.event_year ? Number(form.event_year) : undefined,
      note: form.note || undefined,
    })
  }

  const canSubmit = application.achievements.length > 0 && application.achievements.every((a) => a.documents.length > 0)

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      {!editable && (
        <Card className="border-blue/30 bg-blue/5">
          <div className="flex items-center gap-2">
            <Badge tone={APPLICATION_STATUS_TONE[application.status]}>{application.status_display}</Badge>
            <span className="text-sm text-slate-600">Anketa hozircha tahrirlanmaydi.</span>
          </div>
          {application.review_comment && (
            <p className="mt-2 text-sm text-slate-600">
              <span className="font-medium">Mas'ul xodim izohi:</span> {application.review_comment}
            </p>
          )}
        </Card>
      )}

      <AnimatePresence initial={false}>
        {application.achievements.map((achievement) => (
          <motion.div
            key={achievement.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card>
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {achievement.is_primary && <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />}
                  <span className="font-medium text-navy">{achievement.direction_name}</span>
                  <span className="text-slate-400">/</span>
                  <span className="text-slate-600">{achievement.field_name}</span>
                </div>
                {editable && (
                  <button
                    onClick={() => deleteMutation.mutate(achievement.id)}
                    className="rounded-full p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="blue">{achievement.level_name}</Badge>
                <Badge tone="green">{achievement.result_name}</Badge>
                {achievement.event_year && <Badge tone="slate">{achievement.event_year}</Badge>}
              </div>
              {achievement.note && <p className="mt-2 text-sm text-slate-500">{achievement.note}</p>}

              <div className="mt-3 flex flex-col gap-1.5">
                {achievement.documents.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <span className="flex items-center gap-2 text-slate-700">
                      <FileText className="h-4 w-4" />
                      {doc.original_name}
                      <span className="text-slate-400">({formatBytes(doc.size_bytes)})</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => viewFile(documentDownloadUrl(doc.id))}
                        title="Ko'rish"
                        className="rounded p-1 text-slate-400 hover:bg-blue/10 hover:text-blue"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => downloadFile(documentDownloadUrl(doc.id), doc.original_name)}
                        title="Yuklab olish"
                        className="rounded p-1 text-slate-400 hover:bg-blue/10 hover:text-blue"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      {editable && (
                        <button
                          onClick={() => deleteDocMutation.mutate(doc.id)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {editable && achievement.documents.length < 5 && (
                  <FileUpload
                    accept=".pdf"
                    file={null}
                    onChange={(file) => file && uploadMutation.mutate({ achievementId: achievement.id, file })}
                  />
                )}
                {!editable && achievement.documents.length === 0 && (
                  <span className="text-xs text-red-500">Hujjat biriktirilmagan</span>
                )}
              </div>
            </Card>
          </motion.div>
        ))}
      </AnimatePresence>

      {application.achievements.length === 0 && !showForm && (
        <EmptyState
          icon={<FileText className="h-8 w-8" />}
          title="Hozircha yutuq qo'shilmagan"
          description="Anketani yuborish uchun kamida bitta yutuq va tasdiqlovchi hujjat kerak."
        />
      )}

      {editable && (
        <>
          <AnimatePresence>
            {showForm && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                <Card>
                  <h3 className="mb-3 font-semibold text-navy">Yangi yutuq</h3>
                  <div className="flex flex-col gap-3">
                    <Select
                      label="Yo'nalish"
                      options={directions.map((d) => d.name_uz)}
                      value={directions.find((d) => d.id === Number(form.direction))?.name_uz ?? ''}
                      onChange={(e) => {
                        const d = directions.find((x) => x.name_uz === e.target.value)
                        setForm((prev) => ({ ...prev, direction: d ? String(d.id) : '', field: '' }))
                      }}
                      error={formErrors.direction}
                    />
                    <Select
                      label="Soha"
                      options={spheres.map((f) => f.name_uz)}
                      value={spheres.find((f) => f.id === Number(form.field))?.name_uz ?? ''}
                      onChange={(e) => {
                        const f = spheres.find((x) => x.name_uz === e.target.value)
                        setForm((prev) => ({ ...prev, field: f ? String(f.id) : '' }))
                      }}
                      disabled={!form.direction}
                      error={formErrors.field}
                    />
                    <Select
                      label="Daraja"
                      options={levels.map((l) => l.name_uz)}
                      value={levels.find((l) => l.id === Number(form.level))?.name_uz ?? ''}
                      onChange={(e) => {
                        const l = levels.find((x) => x.name_uz === e.target.value)
                        setForm((prev) => ({ ...prev, level: l ? String(l.id) : '' }))
                      }}
                      error={formErrors.level}
                    />
                    <Select
                      label="Natija"
                      options={results.map((r) => r.name_uz)}
                      value={results.find((r) => r.id === Number(form.result))?.name_uz ?? ''}
                      onChange={(e) => {
                        const r = results.find((x) => x.name_uz === e.target.value)
                        setForm((prev) => ({ ...prev, result: r ? String(r.id) : '' }))
                      }}
                      error={formErrors.result}
                    />
                    <Textarea
                      label="Izoh (ixtiyoriy)"
                      rows={2}
                      value={form.note}
                      onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                    />
                    <div className="flex gap-2">
                      <Button variant="ghost" className="flex-1" onClick={() => setShowForm(false)}>
                        Bekor qilish
                      </Button>
                      <Button className="flex-1" onClick={handleAddSubmit} disabled={createMutation.isPending}>
                        Qo'shish
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {!showForm && (
            <Button variant="ghost" onClick={() => setShowForm(true)} className="flex items-center justify-center gap-2">
              <Plus className="h-4 w-4" /> Yutuq qo'shish
            </Button>
          )}

          <Button
            onClick={() => submitMutation.mutate()}
            disabled={!canSubmit || submitMutation.isPending}
            className="flex items-center justify-center gap-2"
          >
            <Send className="h-4 w-4" />
            {submitMutation.isPending ? 'Yuborilmoqda...' : 'Anketani yuborish'}
          </Button>
          {!canSubmit && application.achievements.length > 0 && (
            <p className="text-center text-xs text-amber-600">Har bir yutuq uchun hujjat biriktiring.</p>
          )}
        </>
      )}
    </div>
  )
}
