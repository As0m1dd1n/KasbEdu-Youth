import { Navigate, Route, Routes } from "react-router-dom";

import { PublicOnlyRoute, RequireAuth } from "./components/RequireAuth";
import { STAFF_ROLES, useAuth } from "./features/auth/AuthContext";
import ChangePasswordPage from "./features/auth/ChangePasswordPage";
import LoginPage from "./features/auth/LoginPage";
import CabinetShell from "./features/cabinet/CabinetShell";
import StaffShell from "./features/review/StaffShell";

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return null;
  return <Navigate to={user.role === "STUDENT" ? "/cabinet" : "/review"} replace />;
}

function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/change-password"
        element={
          <RequireAuth allowPasswordChangePending>
            <ChangePasswordPage />
          </RequireAuth>
        }
      />
      <Route
        path="/cabinet"
        element={
          <RequireAuth allowedRoles={["STUDENT"]}>
            <CabinetShell />
          </RequireAuth>
        }
      />
      <Route
        path="/review"
        element={
          <RequireAuth allowedRoles={STAFF_ROLES}>
            <StaffShell />
          </RequireAuth>
        }
      />
      <Route
        path="/"
        element={
          <RequireAuth>
            <HomeRedirect />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
