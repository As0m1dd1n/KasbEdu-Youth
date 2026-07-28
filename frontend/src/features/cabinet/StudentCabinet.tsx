import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { LogOut, Sparkles, User as UserIcon } from 'lucide-react'
import { PageSpinner } from '../../components/ui'
import { useAuth } from '../auth/AuthContext'
import { getMyApplication } from '../../api/applications'
import { getDirections, getLevels, getResults } from '../../api/directories'
import { ProfilTab } from './ProfilTab'
import { AnketaTab } from './AnketaTab'
import { YutuqlarimTab } from './YutuqlarimTab'

type Tab = 'profil' | 'anketa' | 'yutuqlarim'

const TABS: { id: Tab; label: string }[] = [
  { id: 'profil', label: 'Profil' },
  { id: 'anketa', label: 'Anketa' },
  { id: 'yutuqlarim', label: 'Mening yutuqlarim' },
]

export default function StudentCabinet() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [tab, setTab] = useState<Tab>('profil')

  const applicationQuery = useQuery({ queryKey: ['myApplication'], queryFn: getMyApplication })
  const directionsQuery = useQuery({ queryKey: ['directions'], queryFn: getDirections })
  const levelsQuery = useQuery({ queryKey: ['levels'], queryFn: getLevels })
  const resultsQuery = useQuery({ queryKey: ['results'], queryFn: getResults })

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  if (!user) return null

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="grain relative hidden w-60 shrink-0 flex-col bg-navy text-white sm:flex">
        <div className="flex items-center gap-2 border-b border-white/10 px-5 py-5">
          <Sparkles className="h-5 w-5 text-blue" />
          <span className="font-bold">Iqtidorli Yoshlar</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-white/80 transition-colors hover:text-white"
            >
              {tab === t.id && (
                <motion.span
                  layoutId="cabinet-tab-highlight"
                  className="absolute inset-0 rounded-lg bg-blue"
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
                />
              )}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-2 rounded-lg px-3 py-2 text-white/70">
            <UserIcon className="h-4 w-4" />
            <span className="truncate text-sm">{user.full_name}</span>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 sm:hidden">
            <select
              value={tab}
              onChange={(e) => setTab(e.target.value as Tab)}
              className="rounded-lg border border-slate-300 px-2 py-1 text-sm"
            >
              {TABS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <span className="hidden text-sm font-medium text-slate-700 sm:block">{user.full_name}</span>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100 hover:text-red-600"
          >
            <LogOut className="h-4 w-4" />
            Chiqish
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              {tab === 'profil' && <ProfilTab user={user} />}

              {tab === 'anketa' &&
                (applicationQuery.data && directionsQuery.data && levelsQuery.data && resultsQuery.data ? (
                  <AnketaTab
                    application={applicationQuery.data}
                    directions={directionsQuery.data}
                    levels={levelsQuery.data}
                    results={resultsQuery.data}
                  />
                ) : (
                  <PageSpinner />
                ))}

              {tab === 'yutuqlarim' &&
                (applicationQuery.data ? (
                  <YutuqlarimTab application={applicationQuery.data} />
                ) : (
                  <PageSpinner />
                ))}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}
