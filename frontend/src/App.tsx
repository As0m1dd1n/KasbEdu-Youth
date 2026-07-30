import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Landing from './pages/Landing'
import AuthPage from './features/auth/AuthPage'
import StudentCabinet from './features/cabinet/StudentCabinet'
import { RequireAuth } from './components/RequireAuth'
import { StaffLayout } from './components/layout/StaffLayout'
import { PageSpinner } from './components/ui'

// Staff-only pages are code-split out of the main bundle: the student and
// public-visitor path (the low-bandwidth-first audience per SPEC.md §10)
// should never pay for Recharts and the admin tooling.
const ReviewPage = lazy(() => import('./features/review/ReviewPage'))
const RegistryPage = lazy(() => import('./features/registry/RegistryPage'))
const ReportsPage = lazy(() => import('./features/reports/ReportsPage'))
const ImportPage = lazy(() => import('./features/admin/ImportPage'))
const DirectoriesPage = lazy(() => import('./features/admin/DirectoriesPage'))
const AuditPage = lazy(() => import('./features/admin/AuditPage'))

function App() {
  const location = useLocation()
  // Cross-fade only across the four top-level zones (/, /auth, /cabinet,
  // /staff) — keyed on the first path segment so navigating between staff
  // sub-pages (review/registry/reports/...) doesn't remount the sidebar.
  const sectionKey = location.pathname.split('/')[1] || 'root'

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={sectionKey}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Routes location={location}>
          <Route path="/" element={<Landing />} />
          <Route path="/auth" element={<AuthPage />} />

          <Route element={<RequireAuth allowedRoles={['STUDENT']} />}>
            <Route path="/cabinet" element={<StudentCabinet />} />
          </Route>

          <Route
            element={
              <RequireAuth
                allowedRoles={[
                  'TEXNIKUM_OPERATOR',
                  'TEXNIKUM_ADMIN',
                  'REGION_VIEWER',
                  'AGENCY_ADMIN',
                  'SUPERADMIN',
                ]}
              />
            }
          >
            <Route
              path="/staff"
              element={
                <Suspense fallback={<PageSpinner />}>
                  <StaffLayout />
                </Suspense>
              }
            >
              <Route index element={<Navigate to="review" replace />} />
              <Route path="review" element={<ReviewPage />} />
              <Route path="registry" element={<RegistryPage />} />
              <Route path="reports" element={<ReportsPage />} />

              <Route element={<RequireAuth allowedRoles={['AGENCY_ADMIN', 'SUPERADMIN']} />}>
                <Route path="import" element={<ImportPage />} />
              </Route>

              <Route element={<RequireAuth allowedRoles={['SUPERADMIN']} />}>
                <Route path="directories" element={<DirectoriesPage />} />
                <Route path="audit" element={<AuditPage />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </motion.div>
    </AnimatePresence>
  )
}

export default App
