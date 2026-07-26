import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import { AuthProvider } from "./features/auth/AuthContext";
import "./lib/i18n";

interface MockUser {
  id: number;
  login: string;
  role: string;
  texnikum: number | null;
  region: number | null;
  must_change_password: boolean;
}

function fakeResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function mockAuthenticatedFetch(user: MockUser) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/auth/refresh/")) {
      return fakeResponse({ access: "test-access-token" });
    }
    if (url.includes("/me/")) {
      return fakeResponse(user);
    }
    return fakeResponse({ detail: "not_found" }, 404);
  });
}

function mockAnonymousFetch() {
  return vi.fn(async () => fakeResponse({ detail: "no_refresh_token" }, 401));
}

function renderApp(initialPath: string) {
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe("App routing by role", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("redirects an anonymous visitor to the login page", async () => {
    vi.stubGlobal("fetch", mockAnonymousFetch());
    renderApp("/");

    expect(await screen.findByRole("heading", { name: /tizimga kirish/i })).toBeInTheDocument();
  });

  it("shows the student cabinet shell for a STUDENT user", async () => {
    vi.stubGlobal(
      "fetch",
      mockAuthenticatedFetch({
        id: 1,
        login: "student1",
        role: "STUDENT",
        texnikum: null,
        region: null,
        must_change_password: false,
      }),
    );
    renderApp("/");

    expect(await screen.findByText(/talaba kabineti/i)).toBeInTheDocument();
  });

  it("shows the staff shell for a TEXNIKUM_OPERATOR user", async () => {
    vi.stubGlobal(
      "fetch",
      mockAuthenticatedFetch({
        id: 2,
        login: "operator1",
        role: "TEXNIKUM_OPERATOR",
        texnikum: 1,
        region: null,
        must_change_password: false,
      }),
    );
    renderApp("/");

    expect(await screen.findByText(/xodim paneli/i)).toBeInTheDocument();
  });

  it("forces a pending password change before showing any shell", async () => {
    vi.stubGlobal(
      "fetch",
      mockAuthenticatedFetch({
        id: 3,
        login: "newbie",
        role: "STUDENT",
        texnikum: null,
        region: null,
        must_change_password: true,
      }),
    );
    renderApp("/");

    expect(
      await screen.findByRole("heading", { name: /parolni almashtirish/i }),
    ).toBeInTheDocument();
  });
});
