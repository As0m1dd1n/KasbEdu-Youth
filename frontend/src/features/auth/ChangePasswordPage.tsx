import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { apiFetch, ApiError } from "../../api/client";
import { useAuth } from "./AuthContext";

interface ChangePasswordErrorBody {
  old_password?: string[];
  new_password?: string[];
}

export default function ChangePasswordPage() {
  const { t } = useTranslation();
  const { user, refreshMe, logout } = useAuth();
  const navigate = useNavigate();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError(t("auth.errors.passwordsDoNotMatch"));
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch("/auth/change-password/", {
        method: "POST",
        body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
      });
      await refreshMe();
      navigate("/", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        const body = err.body as ChangePasswordErrorBody;
        if (body.old_password) {
          setError(t("auth.errors.wrongOldPassword"));
        } else if (body.new_password?.some((code) => code === "must_differ_from_old")) {
          setError(t("auth.errors.mustDifferFromOld"));
        } else if (body.new_password) {
          setError(t("auth.errors.passwordRequirementsNotMet"));
        } else {
          setError(t("auth.errors.network"));
        }
      } else {
        setError(t("auth.errors.network"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-lg bg-white p-6 shadow"
      >
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            {t("auth.changePasswordTitle")}
          </h1>
          {user?.must_change_password && (
            <p className="mt-1 text-sm text-amber-600">{t("auth.changePasswordForced")}</p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="old-password" className="block text-sm font-medium text-slate-700">
            {t("auth.oldPasswordLabel")}
          </label>
          <input
            id="old-password"
            type="password"
            autoComplete="current-password"
            required
            value={oldPassword}
            onChange={(event) => setOldPassword(event.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="new-password" className="block text-sm font-medium text-slate-700">
            {t("auth.newPasswordLabel")}
          </label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="confirm-password" className="block text-sm font-medium text-slate-700">
            {t("auth.confirmPasswordLabel")}
          </label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {submitting ? t("common.loading") : t("auth.changePasswordSubmit")}
        </button>

        <button
          type="button"
          onClick={() => logout()}
          className="w-full text-center text-sm text-slate-500 underline"
        >
          {t("common.logout")}
        </button>
      </form>
    </div>
  );
}
