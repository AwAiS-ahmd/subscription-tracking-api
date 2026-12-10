import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { aj } from "../../src/lib/arcjet.js";
import { strictAuthLimiter } from "../../src/middlewares/strictAuthLimit.js";

vi.mock("../../src/lib/arcjet.js", () => ({
  aj: {
    protect: vi.fn(),
  },
}));

const mockProtect = vi.mocked(aj.protect);
const req = {} as Request;
const res = {} as Response;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("strictAuthLimiter middleware", () => {
  it("calls next() when request is allowed", async () => {
    mockProtect.mockResolvedValue({
      isErrored: () => false,
      isDenied: () => false,
    } as never);
    const next: NextFunction = vi.fn();

    await strictAuthLimiter(req, res, next);

    expect(mockProtect).toHaveBeenCalledWith(req, { requested: 1 });
    expect(next).toHaveBeenCalledOnce();
  });

  it("fails open and calls next() when Arcjet returns an error decision", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });
    mockProtect.mockResolvedValue({
      isErrored: () => true,
      isDenied: () => true,
      reason: { message: "Arcjet timeout" },
    } as never);
    const next: NextFunction = vi.fn();

    await strictAuthLimiter(req, res, next);

    expect(errorSpy).toHaveBeenCalledWith("Arcjet error:", "Arcjet timeout");
    expect(next).toHaveBeenCalledOnce();
  });

  it("throws 429 when request is denied", async () => {
    mockProtect.mockResolvedValue({
      isErrored: () => false,
      isDenied: () => true,
    } as never);
    const next: NextFunction = vi.fn();

    await expect(strictAuthLimiter(req, res, next)).rejects.toMatchObject({
      statusCode: 429,
      message: "Too many attempts, try again later",
    });
    expect(next).not.toHaveBeenCalled();
  });
});

