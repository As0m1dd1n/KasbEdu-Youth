import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/AuthContext";

export default function StaffShell() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <h1 className="text-lg font-semibold text-slate-900">{t("review.title")}</h1>
        <button onClick={() => logout()} className="text-sm text-slate-600 underline">
          {t("common.logout")}
        </button>
      </header>
      <main className="p-6">
        <p className="text-slate-600">
          {t("review.greeting", { login: user?.login, role: user?.role })}
        </p>
      </main>
    </div>
  );
}
