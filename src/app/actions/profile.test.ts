import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentSession: vi.fn(),
  updateProfileForUser: vi.fn(),
  logAuthFailure: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/auth/session", () => ({
  getCurrentSession: mocks.getCurrentSession,
}));

vi.mock("@/db/queries/profile", () => ({
  updateProfileForUser: mocks.updateProfileForUser,
}));

vi.mock("@/auth/log", () => ({
  logAuthFailure: mocks.logAuthFailure,
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

import { updateProfileAction } from "./profile";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";

function createFormData(name: string): FormData {
  const formData = new FormData();
  formData.set("name", name);
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentSession.mockResolvedValue({
    user: { id: USER_ID, name: "Current Name", email: "user@example.com" },
  });
  mocks.updateProfileForUser.mockResolvedValue({
    name: "Updated Name",
    email: "user@example.com",
  });
  mocks.redirect.mockImplementation((destination: string) => {
    throw new Error(`redirect:${destination}`);
  });
});

describe("profile server action", () => {
  it("validates and stores a trimmed name for the authenticated user", async () => {
    const result = await updateProfileAction(
      {},
      createFormData(" Updated Name "),
    );

    expect(result).toEqual({ success: "Profile updated." });
    expect(mocks.updateProfileForUser).toHaveBeenCalledWith(USER_ID, {
      name: "Updated Name",
    });
  });

  it("rejects invalid names before database access", async () => {
    const result = await updateProfileAction({}, createFormData(" "));

    expect(result.error).toBe("Name must be at least 2 characters.");
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.updateProfileForUser).not.toHaveBeenCalled();
  });

  it("requires an authenticated session", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    await expect(
      updateProfileAction({}, createFormData("Updated Name")),
    ).rejects.toThrow("redirect:/login");
    expect(mocks.updateProfileForUser).not.toHaveBeenCalled();
  });
});
