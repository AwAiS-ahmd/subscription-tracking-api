import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { aj } from "../../src/lib/arcjet.js";
import { isSpoofedBot } from "@arcjet/inspect";
import { arcjetMiddleware } from "../../src/middlewares/arcjet-middleware.js";

vi.mock("../../src/lib/arcjet.js", () => ({
  aj: {
    protect: vi.fn(),
  },
}));

vi.mock("@arcjet/inspect", () => ({
  isSpoofedBot: vi.fn(() => false),
}));

const mockProtect = vi.mocked(aj.protect);
const mockIsSpoofedBot = vi.mocked(isSpoofedBot);

const req = {} as Request;
const res = {} as Response;
const originalNodeEnv = process.env.NODE_ENV;

function makeDecision(overrides: {
  denied?: boolean;
  rateLimit?: boolean;
  bot?: boolean;
  hosting?: boolean;
  results?: unknown[];
} = {}) {
  return {
    isDenied: () => overrides.denied ?? false,
    reason: {
      isRateLimit: () => overrides.rateLimit ?? false,
      isBot: () => overrides.bot ?? false,
    },
    ip: {
      isHosting: () => overrides.hosting ?? false,
    },
    results: overrides.results ?? [],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockIsSpoofedBot.mockReturnValue(false);
  process.env.NODE_ENV = "test";
});

afterEach(() => {
  process.env.NODE_ENV = originalNodeEnv;
});

describe("arcjetMiddleware", () => {
  it("calls next() when request is allowed", async () => {
    mockProtect.mockResolvedValue(makeDecision() as never);
    const next: NextFunction = vi.fn();

    await arcjetMiddleware(req, res, next);

    expect(mockProtect).toHaveBeenCalledWith(req, { requested: 1 });
    expect(next).toHaveBeenCalledOnce();
  });

  it("throws 429 when rate limited", async () => {
    mockProtect.mockResolvedValue(makeDecision({ denied: true, rateLimit: true }) as never);
    const next: NextFunction = vi.fn();

    await expect(arcjetMiddleware(req, res, next)).rejects.toMatchObject({
      statusCode: 429,
      message: "Too Many Requests",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("throws 403 for bot in production", async () => {
    process.env.NODE_ENV = "production";
    mockProtect.mockResolvedValue(makeDecision({ denied: true, bot: true }) as never);
    const next: NextFunction = vi.fn();

    await expect(arcjetMiddleware(req, res, next)).rejects.toMatchObject({
      statusCode: 403,
      message: "No bots allowed",
    });
  });

  it("allows bot denial in non-production", async () => {
    process.env.NODE_ENV = "development";
    mockProtect.mockResolvedValue(makeDecision({ denied: true, bot: true }) as never);
    const next: NextFunction = vi.fn();

    await arcjetMiddleware(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("throws 403 when denied for non-bot, non-rate-limit reason", async () => {
    mockProtect.mockResolvedValue(makeDecision({ denied: true }) as never);
    const next: NextFunction = vi.fn();

    await expect(arcjetMiddleware(req, res, next)).rejects.toMatchObject({
      statusCode: 403,
      message: "Forbidden",
    });
  });

  it("throws 403 for hosting IP in production", async () => {
    process.env.NODE_ENV = "production";
    mockProtect.mockResolvedValue(makeDecision({ hosting: true }) as never);
    const next: NextFunction = vi.fn();

    await expect(arcjetMiddleware(req, res, next)).rejects.toMatchObject({
      statusCode: 403,
      message: "Forbidden",
    });
  });

  it("throws 403 for spoofed bot in production", async () => {
    process.env.NODE_ENV = "production";
    mockProtect.mockResolvedValue(makeDecision({ results: [{}] }) as never);
    mockIsSpoofedBot.mockReturnValue(true);
    const next: NextFunction = vi.fn();

    await expect(arcjetMiddleware(req, res, next)).rejects.toMatchObject({
      statusCode: 403,
      message: "Forbidden",
    });
  });

  it("allows hosting IP and spoofed bot checks in non-production", async () => {
    process.env.NODE_ENV = "development";
    mockProtect.mockResolvedValue(makeDecision({ hosting: true, results: [{}] }) as never);
    mockIsSpoofedBot.mockReturnValue(true);
    const next: NextFunction = vi.fn();

    await arcjetMiddleware(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });
});

