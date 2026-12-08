import { describe, it, expect, vi, beforeEach } from "vitest";

const { setSession, exchangeCodeForSession } = vi.hoisted(() => ({
  setSession: vi.fn().mockResolvedValue({ error: null }),
  exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { setSession, exchangeCodeForSession } } }));
vi.mock("@capacitor/app", () => ({ App: { addListener: vi.fn() } }));
vi.mock("@capacitor/browser", () => ({ Browser: { open: vi.fn(), close: vi.fn() } }));

import { completeNativeSignIn, NATIVE_AUTH_REDIRECT } from "@/lib/native";

describe("completeNativeSignIn", () => {
  beforeEach(() => vi.clearAllMocks());

  it("mengabaikan alamat lain", async () => {
    expect(await completeNativeSignIn("https://example.com/#access_token=x")).toBe(false);
    expect(setSession).not.toHaveBeenCalled();
  });

  it("membuat sesi dari token di fragmen (alur implicit)", async () => {
    const ok = await completeNativeSignIn(`${NATIVE_AUTH_REDIRECT}#access_token=AT&refresh_token=RT&expires_in=3600&token_type=bearer`);
    expect(ok).toBe(true);
    expect(setSession).toHaveBeenCalledWith({ access_token: "AT", refresh_token: "RT" });
  });

  it("menukar kode (alur PKCE)", async () => {
    expect(await completeNativeSignIn(`${NATIVE_AUTH_REDIRECT}?code=ABC123`)).toBe(true);
    expect(exchangeCodeForSession).toHaveBeenCalledWith("ABC123");
  });

  it("meneruskan pesan error dari penyedia login", async () => {
    await expect(completeNativeSignIn(`${NATIVE_AUTH_REDIRECT}#error=access_denied&error_description=Dibatalkan`)).rejects.toThrow("Dibatalkan");
  });
});
