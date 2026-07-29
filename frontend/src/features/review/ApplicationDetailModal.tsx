import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Eye, FileText, Pencil, Plus, Star, X } from 'lucide-react'
import { Badge, Button, Modal, Textarea, useToast } from '../../components/ui'
import { downloadFile, viewFile } from '../../api/client'
import {
  approveApplication,
  deleteDocument,
  documentDownloadUrl,
  getReviewApplication,
  rejectApplication,
  returnApplication,
  reverseApproval,
  setAchievementReviewNote,
  staffUploadDocument,
  takeApplication,
} from '../../api/applications'
import { formatBytes, formatDateTime } from '../../lib/formatters'
import { APPLICATION_STATUS_TONE } from '../../lib/status'
import { useAuth } from '../auth/AuthContext'

const TEXNIKUM_STAFF = ['TEXNIKUM_OPERATOR', 'TEXNIKUM_ADMIN']
const DOCUMENT_EDIT_ROLES = ['TEXNIKUM_OPERATOR', 'TEXNIKUM_ADMIN', 'SUPERADMIN']

export function ApplicationDetailModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [comment, setComment] = useState('')
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null)
  const [noteDraft, setNoteDraft] = useState('')

  const { data: application } = useQuery({
    queryKey: ['reviewApplication', id],
    queryFn: () => getReviewApplication(id),
  })

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['reviewQueue'] })
    queryClient.invalidateQueries({ queryKey: ['reviewApplication', id] })
  }

  const take = useMutation({
    mutationFn: () => takeApplication(id),
    onSuccess: () => {
      invalidate()
      toast.show("Ko'rib chiqishga olindi")
    },
  })
  const approve = useMutation({
    mutationFn: () => approveApplication(id, comment),
    onSuccess: () => {
      invalidate()
      toast.show("Tasdiqlandi va reestrga qo'shildi")
      onClose()
    },
    onError: () => toast.show('Xatolik yuz berdi', 'error'),
  })
  const reject = useMutation({
    mutationFn: () => rejectApplication(id, comment),
    onSuccess: () => {
      invalidate()
      toast.show('Rad etildi')
      onClose()
    },
  })
  const returnApp = useMutation({
    mutationFn: () => returnApplication(id, comment),
    onSuccess: () => {
      invalidate()
      toast.show('Qaytarildi')
      onClose()
    },
  })
  const reverse = useMutation({
    mutationFn: () => reverseApproval(id),
    onSuccess: () => {
      invalidate()
      toast.show('Tasdiq bekor qilindi')
    },
  })

  const uploadDoc = useMutation({
    mutationFn: ({ achievementId, file }: { achievementId: number; file: File }) =>
      staffUploadDocument(achievementId, file),
    onSuccess: () => {
      invalidate()
      toast.show("Hujjat qo'shildi")
    },
    onError: () => toast.show('Faylni yuklab bo\'lmadi', 'error'),
  })
  const deleteDoc = useMutation({
    mutationFn: (documentId: number) => deleteDocument(documentId),
    onSuccess: () => {
      invalidate()
      toast.show("Hujjat o'chirildi")
    },
  })
  const saveNote = useMutation({
    mutationFn: ({ achievementId, note }: { achievementId: number; note: string }) =>
      setAchievementReviewNote(achievementId, note),
    onSuccess: () => {
      invalidate()
      setEditingNoteId(null)
      toast.show('Izoh saqlandi')
    },
    onError: () => toast.show('Izohni saqlab bo\'lmadi', 'error'),
  })

  const canAct = user && TEXNIKUM_STAFF.includes(user.role)
  const canEditDocs = !!user && DOCUMENT_EDIT_ROLES.includes(user.role) && application?.status === 'IN_REVIEW'

  return (
    <Modal open onClose={onClose} title={application ? application.student_name : 'Yuklanmoqda...'} widthClassName="max-w-2xl">
      {!application ? (
        <div className="py-8 text-center text-slate-400">Yuklanmoqda...</div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={APPLICATION_STATUS_TONE[application.status]}>{application.status_display}</Badge>
            <span className="text-sm text-slate-500">{application.texnikum_name}</span>
            <span className="text-sm text-slate-400">&middot; {application.academic_year}-yil</span>
          </div>

          {application.submitted_at && (
            <p className="text-xs text-slate-400">Yuborilgan: {formatDateTime(application.submitted_at)}</p>
          )}

          <div className="flex flex-col gap-3">
            {application.achievements.map((a) => (
              <div key={a.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {a.is_primary && <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />}
                  <span className="font-medium text-navy">{a.direction_name}</span>
                  <span className="text-slate-400">/</span>
                  <span>{a.field_name}</span>
                </div>
                <div className="mt-1.5 flex gap-1.5">
                  <Badge tone="blue">{a.level_name}</Badge>
                  <Badge tone="green">{a.result_name}</Badge>
                </div>
                {a.note && <p className="mt-1.5 text-sm text-slate-500">{a.note}</p>}
                <div className="mt-2 flex flex-col gap-1">
                  {a.documents.map((doc) => (
                    <div key={doc.id} className="flex w-fit items-center gap-2">
                      <span className="flex items-center gap-2 text-sm text-slate-600">
                        <FileText className="h-3.5 w-3.5" />
                        {doc.original_name}
                        <span className="text-slate-400">({formatBytes(doc.size_bytes)})</span>
                      </span>
                      <button
                        onClick={() => viewFile(documentDownloadUrl(doc.id))}
                        title="Ko'rish"
                        className="rounded p-0.5 text-slate-400 hover:bg-blue/10 hover:text-blue"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => downloadFile(documentDownloadUrl(doc.id), doc.original_name)}
                        title="Yuklab olish"
                        className="rounded p-0.5 text-slate-400 hover:bg-blue/10 hover:text-blue"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      {canEditDocs && (
                        <button
                          onClick={() => deleteDoc.mutate(doc.id)}
                          disabled={deleteDoc.isPending}
                          title="Hujjatni o'chirish"
                          className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {canEditDocs && (
                    <label className="mt-1 flex w-fit cursor-pointer items-center gap-1.5 text-xs font-medium text-blue hover:underline">
                      <Plus className="h-3.5 w-3.5" /> PDF qo'shish
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) uploadDoc.mutate({ achievementId: a.id, file })
                          e.target.value = ''
                        }}
                      />
                    </label>
                  )}
                </div>

                {(a.review_note || canEditDocs) && (
                  <div className="mt-2">
                    {editingNoteId === a.id ? (
                      <div className="flex flex-col gap-1.5">
                        <Textarea
                          rows={2}
                          autoFocus
                          placeholder="Ushbu yutuq bo'yicha izoh (talabaga ko'rinadi)"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                        />
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            className="px-2 py-1 text-xs"
                            onClick={() => saveNote.mutate({ achievementId: a.id, note: noteDraft })}
                            disabled={saveNote.isPending}
                          >
                            Saqlash
                          </Button>
                          <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditingNoteId(null)}>
                            Bekor qilish
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-700">
                        <span>{a.review_note || <span className="italic text-slate-400">Yutuq uchun izoh yo'q</span>}</span>
                        {canEditDocs && (
                          <button
                            onClick={() => {
                              setEditingNoteId(a.id)
                              setNoteDraft(a.review_note)
                            }}
                            title="Izohni tahrirlash"
                            className="shrink-0 text-amber-500 hover:text-amber-800"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {application.review_comment && (
            <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              <span className="font-medium">Izoh:</span> {application.review_comment}
            </div>
          )}

          {canAct && application.status !== 'APPROVED' && application.status !== 'REJECTED' && (
            <Textarea
              label="Izoh (tasdiqlash uchun ixtiyoriy, rad/qaytarish uchun majburiy)"
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          )}

          {canAct && (
            <div className="flex flex-wrap gap-2">
              {application.status === 'SUBMITTED' && (
                <Button onClick={() => take.mutate()} disabled={take.isPending}>
                  Ko'rib chiqishga olish
                </Button>
              )}
              {application.status === 'IN_REVIEW' && (
                <>
                  <Button onClick={() => approve.mutate()} disabled={approve.isPending}>
                    Tasdiqlash (iqtidorli)
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => comment.trim() && returnApp.mutate()}
                    disabled={returnApp.isPending || !comment.trim()}
                  >
                    Qaytarish
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => comment.trim() && reject.mutate()}
                    disabled={reject.isPending || !comment.trim()}
                  >
                    Rad etish
                  </Button>
                </>
              )}
              {application.status === 'APPROVED' && user?.role !== 'TEXNIKUM_OPERATOR' && (
                <Button variant="ghost" onClick={() => reverse.mutate()} disabled={reverse.isPending}>
                  Tasdiqni bekor qilish
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
