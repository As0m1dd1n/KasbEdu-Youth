import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BarChart3,
  ChevronDown,
  ClipboardList,
  LogOut,
  Menu,
  Network,
  ScrollText,
  Sparkles,
  Table2,
  Upload,
  X,
} from 'lucide-react'
import { useAuth } from '../../features/auth/AuthContext'
import type { Role } from '../../api/types'

interface NavItem {
  to: string
  label: string
  icon: typeof ClipboardList
  roles: Role[]
}

const NAV: NavItem[] = [
  {
    to: '/staff/review',
    label: "Ko'rib chiqish",
    icon: ClipboardList,
    roles: ['TEXNIKUM_OPERATOR', 'TEXNIKUM_ADMIN', 'REGION_VIEWER', 'AGENCY_ADMIN', 'SUPERADMIN'],
  },
  {
    to: '/staff/registry',
    label: 'Reestr',
    icon: Table2,
    roles: ['TEXNIKUM_OPERATOR', 'TEXNIKUM_ADMIN', 'REGION_VIEWER', 'AGENCY_ADMIN', 'SUPERADMIN'],
  },
  {
    to: '/staff/reports',
    label: 'Hisobotlar',
    icon: BarChart3,
    roles: ['TEXNIKUM_OPERATOR', 'TEXNIKUM_ADMIN', 'REGION_VIEWER', 'AGENCY_ADMIN', 'SUPERADMIN'],
  },
  { to: '/staff/import', label: 'Talabalar importi', icon: Upload, roles: ['AGENCY_ADMIN', 'SUPERADMIN'] },
  { to: '/staff/directories', label: "Yo'nalishlar", icon: Network, roles: ['SUPERADMIN'] },
  { to: '/staff/audit', label: 'Audit jurnali', icon: ScrollText, roles: ['SUPERADMIN'] },
]

export function StaffLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  if (!user) return null
  const items = NAV.filter((item) => item.roles.includes(user.role))

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <SidebarContent items={items} />
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <motion.div
            className="absolute inset-0 bg-slate-900/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setMobileOpen(false)}
          />
          <motion.aside
            className="relative flex w-64 flex-col border-r border-slate-200 bg-white"
            initial={{ x: -260 }}
            animate={{ x: 0 }}
            exit={{ x: -260 }}
            transition={{ duration: 0.2 }}
          >
            <button
              className="absolute right-3 top-3 rounded-full p-1 text-slate-400 hover:bg-slate-100"
              onClick={() => setMobileOpen(false)}
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent items={items} onNavigate={() => setMobileOpen(false)} />
          </motion.aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block" />

          <div className="relative">
            <button
              onClick={() => setUserMenuOpen((o) => !o)}
              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-50"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
                {user.full_name.slice(0, 1).toUpperCase()}
              </div>
              <div className="hidden text-left sm:block">
                <div className="text-sm font-medium text-slate-800">{user.full_name}</div>
                <div className="text-xs text-slate-400">{user.role_display}</div>
              </div>
              <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setUserMenuOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 z-40 mt-2 w-48 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg shadow-brand-950/10"
                  >
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-red-50 hover:text-red-600"
                    >
                      <LogOut className="h-4 w-4" />
                      Chiqish
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}

function SidebarContent({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <>
      <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
        <span className="font-bold text-navy">Iqtidorli Yoshlar</span>
      </div>
      <div className="px-5 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">Menu</div>
      <nav className="flex flex-1 flex-col gap-1 px-3 pb-3">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-navy'
              }`
            }
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </>
  )
}
