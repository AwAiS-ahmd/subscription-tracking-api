import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../../src/lib/prisma.js";
import { hashToken } from "../../src/utils/issue-refreshToken.js";
import { refresh, signOut } from "../../src/controllers/auth.controller.js";

vi.mock("../../src/config/env.js", () => ({
  env: { JWT_SECRET: "test-secret", EXPIRES_IN: "30m" },
}));

vi.mock("../../src/lib/prisma.js", () => ({
  prisma: {
    refreshToken: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("jsonwebtoken", () => ({
  default: { sign: vi.fn(() => "new-access-token") },
}));

const mockFindUnique = vi.mocked(prisma.refreshToken.findUnique);
const mockUpdateMany = vi.mocked(prisma.refreshToken.updateMany);
const mockTransaction = vi.mocked(prisma.$transaction);

function makeReq(cookies: Record<string, string> = {}): Request {
  return {
    cookies,
    ip: "127.0.0.1",
    get: vi.fn(() => "vitest-agent"),
  } as unknown as Request;
}

function makeRes() {
  const res = {
    cookie: vi.fn(),
    clearCookie: vi.fn(),
    status: vi.fn(),
    json: vi.fn(),
  };
  res.cookie.mockReturnValue(res);
  res.clearCookie.mockReturnValue(res);
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res as unknown as Response & {
    cookie: ReturnType<typeof vi.fn>;
    clearCookie: ReturnType<typeof vi.fn>;
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("refresh controller", () => {
  it("throws 401 when refreshToken cookie is missing", async () => {
    const req = makeReq({});
    const res = makeRes();

    await expect(refresh(req, res)).rejects.toMatchObject({
      statusCode: 401,
      message: "Refresh token missing",
    });
  });

  it("clears cookie and throws 401 when token is not found in database", async () => {
    const req = makeReq({ refreshToken: "unknown-token" });
    const res = makeRes();
    mockFindUnique.mockResolvedValue(null);

    await expect(refresh(req, res)).rejects.toMatchObject({
      statusCode: 401,
      message: "Invalid refresh token",
    });
    expect(res.clearCookie).toHaveBeenCalledWith("refreshToken", expect.objectContaining({ path: "/auth" }));
  });

  it("clears cookie and throws 401 when token is revoked", async () => {
    const req = makeReq({ refreshToken: "revoked-token" });
    const res = makeRes();
    mockFindUnique.mockResolvedValue({
      id: "rt-1",
      userId: "user-1",
      revokedAt: new Date("2025-01-01"),
      expiresAt: new Date(Date.now() + 60_000),
    } as never);

    await expect(refresh(req, res)).rejects.toMatchObject({
      statusCode: 401,
      message: "Refresh token expired or revoked",
    });
    expect(res.clearCookie).toHaveBeenCalledWith("refreshToken", expect.any(Object));
  });

  it("clears cookie and throws 401 when token is expired", async () => {
    const req = makeReq({ refreshToken: "expired-token" });
    const res = makeRes();
    mockFindUnique.mockResolvedValue({
      id: "rt-1",
      userId: "user-1",
      revokedAt: null,
      expiresAt: new Date(Date.now() - 1000),
    } as never);

    await expect(refresh(req, res)).rejects.toMatchObject({
      statusCode: 401,
      message: "Refresh token expired or revoked",
    });
    expect(res.clearCookie).toHaveBeenCalledWith("refreshToken", expect.any(Object));
  });

  it("throws 401 when concurrent request already revoked the token inside transaction", async () => {
    const req = makeReq({ refreshToken: "race-token" });
    const res = makeRes();
    mockFindUnique.mockResolvedValue({
      id: "rt-1",
      userId: "user-1",
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);

    const tx = {
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn(),
      },
    };
    mockTransaction.mockImplementation(async (cb) => cb(tx as never));

    await expect(refresh(req, res)).rejects.toMatchObject({
      statusCode: 401,
      message: "Refresh token already used",
    });
    expect(tx.refreshToken.create).not.toHaveBeenCalled();
  });

  it("rotates refresh token, sets both cookies, and returns 200 on success", async () => {
    const req = makeReq({ refreshToken: "valid-token" });
    const res = makeRes();
    mockFindUnique.mockResolvedValue({
      id: "rt-1",
      userId: "user-1",
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);

    const tx = {
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn().mockResolvedValue({}),
      },
    };
    mockTransaction.mockImplementation(async (cb) => cb(tx as never));

    await refresh(req, res);

    expect(mockFindUnique).toHaveBeenCalledWith({
      where: { tokenHash: hashToken("valid-token") },
    });
    expect(jwt.sign).toHaveBeenCalledWith(
      { sub: "user-1" },
      "test-secret",
      { expiresIn: "15m" },
    );
    expect(tx.refreshToken.create).toHaveBeenCalledOnce();
    expect(res.cookie).toHaveBeenCalledWith("accessToken", "new-access-token", expect.any(Object));
    expect(res.cookie).toHaveBeenCalledWith("refreshToken", expect.any(String), expect.any(Object));
    expect(res.status).toHaveBeenCalledWith(200);
  });
});

describe("signOut controller", () => {
  it("revokes refresh token in database and clears cookies when token cookie exists", async () => {
    const req = makeReq({ refreshToken: "active-token" });
    const res = makeRes();
    mockUpdateMany.mockResolvedValue({ count: 1 } as never);

    await signOut(req, res);

    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { tokenHash: hashToken("active-token"), revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(res.clearCookie).toHaveBeenCalledWith("accessToken", { path: "/" });
    expect(res.clearCookie).toHaveBeenCalledWith("refreshToken", { path: "/auth" });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("clears cookies without querying database when refreshToken cookie is absent", async () => {
    const req = makeReq({});
    const res = makeRes();

    await signOut(req, res);

    expect(mockUpdateMany).not.toHaveBeenCalled();
    expect(res.clearCookie).toHaveBeenCalledWith("accessToken", { path: "/" });
    expect(res.clearCookie).toHaveBeenCalledWith("refreshToken", { path: "/auth" });
    expect(res.status).toHaveBeenCalledWith(200);
  });
});

