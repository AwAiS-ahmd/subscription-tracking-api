import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../../src/lib/prisma.js";
import { authenticate } from "../../src/middlewares/auth-middleware.js";

vi.mock("../../src/config/env.js", () => ({
  env: { JWT_SECRET: "test-secret" },
}));

vi.mock("../../src/lib/prisma.js", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
  },
}));

const mockFindUnique = vi.mocked(prisma.user.findUnique);

function makeReq(cookies: Record<string, string> = {}): Request {
  return { cookies } as unknown as Request;
}

const res = {} as Response;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("authenticate middleware", () => {
  it("throws 401 when accessToken cookie is missing", async () => {
    const req = makeReq({});
    const next: NextFunction = vi.fn();

    await expect(authenticate(req, res, next)).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("throws 401 with expired message when token is expired", async () => {
    const expiredToken = jwt.sign({ id: "user-1", role: "USER" }, "test-secret", {
      expiresIn: -10,
    });
    const req = makeReq({ accessToken: expiredToken });
    const next: NextFunction = vi.fn();

    await expect(authenticate(req, res, next)).rejects.toMatchObject({
      statusCode: 401,
      message: "Unauthorized: Access token expired",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("throws 401 with invalid message when token is malformed or signed with wrong secret", async () => {
    const badToken = jwt.sign({ id: "user-1", role: "USER" }, "wrong-secret");
    const req = makeReq({ accessToken: badToken });
    const next: NextFunction = vi.fn();

    await expect(authenticate(req, res, next)).rejects.toMatchObject({
      statusCode: 401,
      message: "Unauthorized: Invalid access token",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("throws 401 when decoded user does not exist in database", async () => {
    const token = jwt.sign({ id: "missing-user", role: "USER" }, "test-secret");
    mockFindUnique.mockResolvedValue(null);
    const req = makeReq({ accessToken: token });
    const next: NextFunction = vi.fn();

    await expect(authenticate(req, res, next)).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("attaches user to req.user and calls next() on valid token", async () => {
    const user = {
      id: "user-1",
      name: "Alice",
      email: "alice@example.com",
      createdAt: new Date(),
      updatedAt: new Date(),
      role: "USER" as const,
    };
    const token = jwt.sign({ id: user.id, role: user.role }, "test-secret");
    mockFindUnique.mockResolvedValue(user as never);
    const req = makeReq({ accessToken: token });
    const next: NextFunction = vi.fn();

    await authenticate(req, res, next);

    expect(mockFindUnique).toHaveBeenCalledWith({
      where: { id: user.id },
      omit: { password: true },
    });
    expect(req.user).toEqual(user);
    expect(next).toHaveBeenCalledOnce();
  });
});

