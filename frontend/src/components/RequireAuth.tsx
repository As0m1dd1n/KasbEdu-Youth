import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router-dom";

import { useAuth, type Role } from "../features/auth/AuthContext";

interface RequireAuthProps {
  children: ReactNode;
  allowedRoles?: Role[];
  allowPasswordChangePending?: boolean;
}

export function RequireAuth({
  children,
  allowedRoles,
  allowPasswordChangePending = false,
}: RequireAuthProps) {
  const { status, user } = useAuth();
  const { t } = useTranslation();

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        {t("common.loading")}
      </div>
    );
  }

  if (status === "anonymous" || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.must_change_password && !allowPasswordChangePending) {
    return <Navigate to="/change-password" replace />;
  }

  if (!user.must_change_password && allowPasswordChangePending) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  if (status === "authenticated") {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}
