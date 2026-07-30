import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Lock, Table2, Unlock, WifiOff } from 'lucide-react'
import { Button, Card, EmptyState, PageSpinner, useToast } from '../../components/ui'
import { getDirections, getLevels, getResults } from '../../api/directories'
import { getRegistryRecords, lockRegistry, unlockRegistry } from '../../api/registry'
import { useAuth } from '../auth/AuthContext'
import { RegistryRow } from './RegistryRow'

const TEXNIKUM_ADMIN_PLUS = ['TEXNIKUM_ADMIN', 'AGENCY_ADMIN', 'SUPERADMIN']
const EDITOR_ROLES = ['TEXNIKUM_OPERATOR', 'TEXNIKUM_ADMIN']

export default function RegistryPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [year] = useState(new Date().getFullYear())
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  const recordsQuery = useQuery({ queryKey: ['registryRecords', year], queryFn: () => getRegistryRecords(year) })
  const directionsQuery = useQuery({ queryKey: ['directions'], queryFn: getDirections })
  const levelsQuery = useQuery({ queryKey: ['levels'], queryFn: getLevels })
  const resultsQuery = useQuery({ queryKey: ['results'], queryFn: getResults })

  const lockMutation = useMutation({
    mutationFn: () => lockRegistry(year),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['registryRecords'] })
      toast.show(`${res.locked} ta qator yakunlandi`)
    },
  })
  const unlockMutation = useMutation({
    mutationFn: () => unlockRegistry(year),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['registryRecords'] })
      toast.show(`${res.unlocked} ta qator blokdan chiqarildi`)
    },
  })

  const canEdit = !!user && EDITOR_ROLES.includes(user.role)
  const canLock = !!user && TEXNIKUM_ADMIN_PLUS.includes(user.role)

  const ready = recordsQuery.data && directionsQuery.data && levelsQuery.data && resultsQuery.data

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Iqtidorli yoshlar reestri</h1>
          <p className="text-sm text-slate-500">{year}-o'quv yili &middot; har bir qator alohida saqlanadi</p>
        </div>
        {canLock && (
          <div className="flex gap-2">
            <Button variant="secondary" className="flex items-center gap-1.5" onClick={() => lockMutation.mutate()}>
              <Lock className="h-4 w-4" /> Ro'yxatni yakunlash
            </Button>
            <Button variant="ghost" className="flex items-center gap-1.5" onClick={() => unlockMutation.mutate()}>
              <Unlock className="h-4 w-4" /> Blokdan chiqarish
            </Button>
          </div>
        )}
      </div>

      {!online && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-700">
          <WifiOff className="h-4 w-4" />
          Oflayn rejim — o'zgarishlar qurilmada saqlanmoqda, ulanish tiklanganda avtomatik yuboriladi.
        </div>
      )}

      <Card className="overflow-x-auto">
        {!ready ? (
          <PageSpinner />
        ) : recordsQuery.data!.results.length === 0 ? (
          <EmptyState icon={<Table2 className="h-8 w-8" />} title="Reestr bo'sh" description="Tasdiqlangan talabalar shu yerda ko'rinadi." />
        ) : (
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">F.I.O</th>
                <th className="py-2 pr-4 font-medium">Texnikum</th>
                <th className="py-2 pr-4 font-medium">Kurs</th>
                <th className="py-2 pr-4 font-medium">Yo'nalish</th>
                <th className="py-2 pr-4 font-medium">Soha</th>
                <th className="py-2 pr-4 font-medium">Daraja</th>
                <th className="py-2 pr-4 font-medium">Natija</th>
                <th className="py-2 pr-4 font-medium">Holat</th>
                <th className="py-2 pr-4 font-medium" />
              </tr>
            </thead>
            <tbody>
              {recordsQuery.data!.results.map((record) => (
                <RegistryRow
                  key={record.id}
                  record={record}
                  directions={directionsQuery.data!}
                  levels={levelsQuery.data!}
                  results={resultsQuery.data!}
                  canEdit={canEdit}
                />
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}
