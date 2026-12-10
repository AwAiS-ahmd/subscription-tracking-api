import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import signUpService from "../../src/services/auth-service/sign-up.service.js";

vi.mock("../../src/lib/prisma.js", () => ({
  prisma: {
    user: { findUnique: vi.fn(), create: vi.fn() },
    refreshToken: { create: vi.fn() },
  },
}));

vi.mock("bcrypt", () => ({
  default: {
    genSalt: vi.fn(() => "salt"),
    hash: vi.fn(() => "hashed-password"),
  },
}));

vi.mock("jsonwebtoken", () => ({
  default: { sign: vi.fn(() => "mock-access-token") },
}));

vi.mock("../../src/config/env.js", () => ({
  env: { JWT_SECRET: "test-secret", EXPIRES_IN: "30m" },
}));

const mockFindUnique = vi.mocked(prisma.user.findUnique);
const mockCreate = vi.mocked(prisma.user.create);
const mockRefreshCreate = vi.mocked(prisma.refreshToken.create);

const createdUser = {
  id: "user-1",
  name: "Alice",
  email: "alice@example.com",
  createdAt: new Date("2025-01-01T00:00:00.000Z"),
  role: "USER" as const,
};

const meta = { userAgent: "vitest", ip: "127.0.0.1" };
const validInput = { name: "Alice", email: "alice@example.com", password: "Secret1!" };

beforeEach(() => {
  vi.clearAllMocks();
  mockRefreshCreate.mockResolvedValue({} as never);
});

describe("signUpService", () => {
  it("returns user, accessToken, and refreshToken on success", async () => {
    mockFindUnique.mockResolvedValue(null);
    mockCreate.mockResolvedValue(createdUser as never);

    const result = await signUpService(validInput, meta);

    expect(result.user).toEqual(createdUser);
    expect(result.accessToken).toBe("mock-access-token");
    expect(typeof result.refreshToken).toBe("string");
    expect(result.refreshToken.length).toBeGreaterThan(0);
  });

  it("throws 409 when email already exists", async () => {
    mockFindUnique.mockResolvedValue(createdUser as never);

    await expect(signUpService(validInput, meta)).rejects.toMatchObject({
      statusCode: 409,
      message: "User already exists.",
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("hashes the password with salt rounds 12 before saving", async () => {
    mockFindUnique.mockResolvedValue(null);
    mockCreate.mockResolvedValue(createdUser as never);

    await signUpService(validInput, meta);

    expect(bcrypt.genSalt).toHaveBeenCalledWith(12);
    expect(bcrypt.hash).toHaveBeenCalledWith("Secret1!", "salt");
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        name: "Alice",
        email: "alice@example.com",
        password: "hashed-password",
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        role: true,
      },
    });
  });

  it("signs JWT with user id, role, secret, and expiresIn", async () => {
    mockFindUnique.mockResolvedValue(null);
    mockCreate.mockResolvedValue(createdUser as never);

    await signUpService(validInput, meta);

    expect(jwt.sign).toHaveBeenCalledWith(
      { id: createdUser.id, role: createdUser.role },
      "test-secret",
      { expiresIn: "30m" },
    );
  });

  it("creates a refresh token in the database with metadata", async () => {
    mockFindUnique.mockResolvedValue(null);
    mockCreate.mockResolvedValue(createdUser as never);

    await signUpService(validInput, meta);

    expect(mockRefreshCreate).toHaveBeenCalledOnce();
    const arg = mockRefreshCreate.mock.calls[0]?.[0]?.data;
    expect(arg).toMatchObject({
      userId: createdUser.id,
      userAgent: "vitest",
      ip: "127.0.0.1",
    });
    expect(arg?.tokenHash).toHaveLength(64);
    expect(arg?.expiresAt).toBeInstanceOf(Date);
  });

  it("handles null userAgent and ip metadata", async () => {
    mockFindUnique.mockResolvedValue(null);
    mockCreate.mockResolvedValue(createdUser as never);

    await signUpService(validInput, { userAgent: null, ip: null });

    const arg = mockRefreshCreate.mock.calls[0]?.[0]?.data;
    expect(arg).toMatchObject({ userAgent: null, ip: null });
  });

  it("does not hash password when email is already taken", async () => {
    mockFindUnique.mockResolvedValue(createdUser as never);

    await expect(signUpService(validInput, meta)).rejects.toThrow();

    expect(bcrypt.hash).not.toHaveBeenCalled();
    expect(mockRefreshCreate).not.toHaveBeenCalled();
  });
});
