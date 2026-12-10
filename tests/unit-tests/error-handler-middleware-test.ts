import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import errorHandler from "../../src/middlewares/globalErrorHandler.middleware.js";
import AppError from "../../src/utils/AppError.util.js";

function makeRes() {
  const json = vi.fn().mockReturnThis();
  const status = vi.fn().mockReturnValue({ json });
  return { res: { status } as unknown as Response, status, json };
}

const req = {} as Request;
const next = vi.fn() as NextFunction;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("globalErrorHandler middleware", () => {
  it("handles ZodError with 400 and field-level errors", () => {
    const schema = z.object({ email: z.string().email(), profile: z.object({ age: z.number() }) });
    const parsed = schema.safeParse({ email: "bad", profile: { age: "abc" } });
    if (parsed.success) throw new Error("Expected failure");

    const { res, status, json } = makeRes();

    errorHandler(parsed.error, req, res, next);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      status: "fail",
      message: "Validation error",
      errors: expect.arrayContaining([
        expect.objectContaining({ field: "email" }),
        expect.objectContaining({ field: "profile.age" }),
      ]),
    });
  });

  it("handles 4xx AppError with its statusCode, 'fail', and message", () => {
    const { res, status, json } = makeRes();
    const err = new AppError(404, "Resource not found");

    errorHandler(err, req, res, next);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      status: "fail",
      message: "Resource not found",
    });
  });

  it("handles 5xx AppError with its statusCode, 'error', and message", () => {
    const { res, status, json } = makeRes();
    const err = new AppError(503, "Service unavailable");

    errorHandler(err, req, res, next);

    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith({
      status: "error",
      message: "Service unavailable",
    });
  });

  it("handles unexpected non-AppError with 500 and generic message", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { res, status, json } = makeRes();
    const err = new Error("Database credentials leaked");

    errorHandler(err, req, res, next);

    expect(consoleSpy).toHaveBeenCalledWith(err);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      status: "error",
      message: "Something went wrong",
    });
  });
});

