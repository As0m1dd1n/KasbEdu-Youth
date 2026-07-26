import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch, ApiError, setAccessToken } from "./client";

function fakeResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe("apiFetch", () => {
  beforeEach(() => {
    setAccessToken(null);
    document.cookie = "";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns parsed JSON on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => fakeResponse({ hello: "world" })),
    );

    const result = await apiFetch<{ hello: string }>("/anything/");
    expect(result).toEqual({ hello: "world" });
  });

  it("returns undefined for a 204 response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => fakeResponse(null, 204)),
    );

    const result = await apiFetch("/anything/");
    expect(result).toBeUndefined();
  });

  it("retries once via refresh on a 401, then succeeds", async () => {
    let call = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      call += 1;
      const url = String(input);
      if (url.includes("/auth/refresh/")) {
        return fakeResponse({ access: "new-token" });
      }
      if (call === 1) {
        return fakeResponse({ detail: "expired" }, 401);
      }
      return fakeResponse({ ok: true });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiFetch<{ ok: boolean }>("/protected/");
    expect(result).toEqual({ ok: true });
  });

  it("throws ApiError when the retried request still fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/auth/refresh/")) {
          return fakeResponse({ detail: "no_refresh_token" }, 401);
        }
        return fakeResponse({ detail: "unauthorized" }, 401);
      }),
    );

    await expect(apiFetch("/protected/")).rejects.toBeInstanceOf(ApiError);
  });

  it("does not attempt a refresh when skipAuthRetry is set", async () => {
    const fetchMock = vi.fn(async () => fakeResponse({ detail: "invalid_credentials" }, 401));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiFetch("/auth/login/", { method: "POST", skipAuthRetry: true }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
