import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  headers: vi.fn(),
  cookies: vi.fn(),
  redirect: vi.fn(),
  registerAccount: vi.fn(),
  login: vi.fn(),
  changePassword: vi.fn(),
  getCurrentSession: vi.fn(),
  revokeSessionToken: vi.fn(),
  clearSessionCookie: vi.fn(),
  setSessionCookie: vi.fn(),
  logAuthFailure: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: mocks.cookies,
  headers: mocks.headers,
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/auth/service", () => ({
  changePassword: mocks.changePassword,
  login: mocks.login,
  registerAccount: mocks.registerAccount,
}));

vi.mock("@/auth/session", () => ({
  clearSessionCookie: mocks.clearSessionCookie,
  getCurrentSession: mocks.getCurrentSession,
  revokeSessionToken: mocks.revokeSessionToken,
  setSessionCookie: mocks.setSessionCookie,
  SESSION_COOKIE_NAME: "tendo_session",
}));

vi.mock("@/auth/log", () => ({
  logAuthFailure: mocks.logAuthFailure,
}));

import {
  changePasswordAction,
  loginAction,
  logoutAction,
  registerAction,
} from "./auth";

function createFormData(fields: Record<string, string>): FormData {
  const formData = new FormData();

  for (const [key, value] of Object.entries(fields)) {
    formData.set(key, value);
  }

  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.redirect.mockImplementation((destination: string) => {
    throw new Error(`redirect:${destination}`);
  });
  mocks.headers.mockResolvedValue(new Headers());
  mocks.setSessionCookie.mockResolvedValue(undefined);
  mocks.clearSessionCookie.mockResolvedValue(undefined);
  mocks.revokeSessionToken.mockResolvedValue(undefined);
});

describe("authentication server actions", () => {
  it("uses the same generic response for invalid and incorrect login credentials", async () => {
    const invalidForm = createFormData({
      email: "not-an-email",
      password: "passphrase",
    });
    const invalidResult = await loginAction({}, invalidForm);

    mocks.login.mockResolvedValue(null);
    const incorrectResult = await loginAction(
      {},
      createFormData({
        email: "user@example.com",
        password: "incorrect password",
      }),
    );

    expect(invalidResult).toEqual({ error: "Invalid email or password." });
    expect(incorrectResult).toEqual(invalidResult);
  });

  it("sets the secure session cookie before redirecting after login", async () => {
    const expiresAt = new Date("2027-01-01T00:00:00Z");
    mocks.login.mockResolvedValue({
      user: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Tendo User",
        email: "user@example.com",
      },
      token: "a".repeat(43),
      expiresAt,
    });

    await expect(
      loginAction(
        {},
        createFormData({
          email: "user@example.com",
          password: "a secure passphrase",
        }),
      ),
    ).rejects.toThrow("redirect:/dashboard");

    expect(mocks.setSessionCookie).toHaveBeenCalledWith(
      "a".repeat(43),
      expiresAt,
    );
  });

  it("keeps duplicate registration errors generic and does not set a cookie", async () => {
    mocks.registerAccount.mockResolvedValue(null);

    const result = await registerAction(
      {},
      createFormData({
        name: "Tendo User",
        email: "user@example.com",
        password: "a secure passphrase",
        confirmPassword: "a secure passphrase",
      }),
    );

    expect(result.error).toBe(
      "Unable to create an account with those details.",
    );
    expect(mocks.setSessionCookie).not.toHaveBeenCalled();
  });

  it("creates an authenticated session after successful registration", async () => {
    const expiresAt = new Date("2027-01-01T00:00:00Z");
    mocks.registerAccount.mockResolvedValue({
      user: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Tendo User",
        email: "user@example.com",
      },
      token: "c".repeat(43),
      expiresAt,
    });

    await expect(
      registerAction(
        {},
        createFormData({
          name: "Tendo User",
          email: "user@example.com",
          password: "a secure passphrase",
          confirmPassword: "a secure passphrase",
        }),
      ),
    ).rejects.toThrow("redirect:/dashboard");

    expect(mocks.setSessionCookie).toHaveBeenCalledWith(
      "c".repeat(43),
      expiresAt,
    );
  });

  it("revokes the database session and clears its cookie during logout", async () => {
    mocks.cookies.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: "b".repeat(43) }),
    });

    await expect(logoutAction()).rejects.toThrow("redirect:/login");

    expect(mocks.revokeSessionToken).toHaveBeenCalledWith("b".repeat(43));
    expect(mocks.clearSessionCookie).toHaveBeenCalledOnce();
  });

  it("uses the authenticated session identity for password changes", async () => {
    mocks.getCurrentSession.mockResolvedValue({
      id: "session-id",
      userId: "550e8400-e29b-41d4-a716-446655440000",
      expiresAt: new Date("2027-01-01T00:00:00Z"),
      user: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Tendo User",
        email: "user@example.com",
      },
    });
    mocks.changePassword.mockResolvedValue(true);

    const result = await changePasswordAction(
      {},
      createFormData({
        currentPassword: "current passphrase",
        newPassword: "new secure passphrase",
        confirmPassword: "new secure passphrase",
      }),
    );

    expect(mocks.changePassword).toHaveBeenCalledWith(
      {
        currentPassword: "current passphrase",
        newPassword: "new secure passphrase",
        confirmPassword: "new secure passphrase",
      },
      "550e8400-e29b-41d4-a716-446655440000",
      "session-id",
    );
    expect(result.success).toContain("Other active sessions");
  });

  it("redirects unauthenticated password changes to sign-in", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    await expect(
      changePasswordAction(
        {},
        createFormData({
          currentPassword: "current",
          newPassword: "new secure passphrase",
          confirmPassword: "new secure passphrase",
        }),
      ),
    ).rejects.toThrow("redirect:/login");
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });
});
