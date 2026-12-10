import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import signInService from "../../src/services/auth-service/sign-in.service.js";

vi.mock("../../src/lib/prisma.js", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    refreshToken: { create: vi.fn() },
  },
}));

vi.mock("bcrypt", () => ({
  default: { compare: vi.fn() },
}));

vi.mock("jsonwebtoken", () => ({
  default: { sign: vi.fn(() => "mock-access-token") },
}));

vi.mock("../../src/config/env.js", () => ({
  env: { JWT_SECRET: "test-secret", EXPIRES_IN: "30m" },
}));

const mockFindUnique = vi.mocked(prisma.user.findUnique);
const mockCompare = vi.mocked(bcrypt.compare);
const mockRefreshCreate = vi.mocked(prisma.refreshToken.create);

const dbUser = {
  id: "user-1",
  name: "Alice",
  email: "alice@example.com",
  password: "hashed-password",
  createdAt: new Date("2025-01-01T00:00:00.000Z"),
  role: "USER" as const,
};

const meta = { userAgent: "vitest", ip: "127.0.0.1" };

beforeEach(() => {
  vi.clearAllMocks();
  mockRefreshCreate.mockResolvedValue({} as never);
});

describe("signInService", () => {
  it("returns accessToken, refreshToken, and user without password on success", async () => {
    mockFindUnique.mockResolvedValue(dbUser as never);
    mockCompare.mockResolvedValue(true as never);

    const result = await signInService({ email: "alice@example.com", password: "Secret1!" }, meta);

    expect(result.accessToken).toBe("mock-access-token");
    expect(typeof result.refreshToken).toBe("string");
    expect(result.refreshToken.length).toBeGreaterThan(0);
    expect(result.user).not.toHaveProperty("password");
    expect(result.user.email).toBe("alice@example.com");
  });

  it("throws 401 when user does not exist", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(
      signInService({ email: "ghost@example.com", password: "Secret1!" }, meta),
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(mockCompare).not.toHaveBeenCalled();
    expect(mockRefreshCreate).not.toHaveBeenCalled();
  });

  it("throws 401 when password is wrong", async () => {
    mockFindUnique.mockResolvedValue(dbUser as never);
    mockCompare.mockResolvedValue(false as never);

    await expect(
      signInService({ email: "alice@example.com", password: "WrongPass1" }, meta),
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(mockRefreshCreate).not.toHaveBeenCalled();
  });

  it("signs the JWT with user id and role", async () => {
    mockFindUnique.mockResolvedValue(dbUser as never);
    mockCompare.mockResolvedValue(true as never);

    await signInService({ email: "alice@example.com", password: "Secret1!" }, meta);

    expect(jwt.sign).toHaveBeenCalledWith(
      { id: dbUser.id, role: dbUser.role },
      "test-secret",
      { expiresIn: "30m" },
    );
  });

  it("creates a refresh token in the database", async () => {
    mockFindUnique.mockResolvedValue(dbUser as never);
    mockCompare.mockResolvedValue(true as never);

    await signInService({ email: "alice@example.com", password: "Secret1!" }, meta);

    expect(mockRefreshCreate).toHaveBeenCalledOnce();
    const arg = mockRefreshCreate.mock.calls[0]?.[0]?.data;
    expect(arg).toMatchObject({ userId: dbUser.id, userAgent: "vitest", ip: "127.0.0.1" });
    expect(arg?.tokenHash).toHaveLength(64);
  });

  it("handles null metadata fields", async () => {
    mockFindUnique.mockResolvedValue(dbUser as never);
    mockCompare.mockResolvedValue(true as never);

    await signInService({ email: "alice@example.com", password: "Secret1!" }, { userAgent: null, ip: null });

    const arg = mockRefreshCreate.mock.calls[0]?.[0]?.data;
    expect(arg).toMatchObject({ userAgent: null, ip: null });
  });

  it("uses identical error message for missing user and wrong password", async () => {
    mockFindUnique.mockResolvedValue(null);
    let err1: { message: string } | undefined;
    try { await signInService({ email: "x@x.com", password: "P" }, meta); } catch (e) { err1 = e as never; }

    mockFindUnique.mockResolvedValue(dbUser as never);
    mockCompare.mockResolvedValue(false as never);
    let err2: { message: string } | undefined;
    try { await signInService({ email: "alice@example.com", password: "P" }, meta); } catch (e) { err2 = e as never; }

    expect(err1?.message).toBe(err2?.message);
  });
});
