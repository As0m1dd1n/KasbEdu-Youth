import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import type { Role } from '../api/types'

interface RequireAuthProps {
  allowedRoles?: Role[]
  allowPasswordChangePending?: boolean
}

function homeFor(role: Role) {
  return role === 'STUDENT' ? '/cabinet' : '/staff'
}

export function RequireAuth({ allowedRoles, allowPasswordChangePending = false }: RequireAuthProps) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-navy border-t-transparent" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/auth" replace state={{ from: location }} />
  }

  if (user.must_change_password && !allowPasswordChangePending) {
    return <Navigate to="/auth" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={homeFor(user.role)} replace />
  }

  return <Outlet />
}
