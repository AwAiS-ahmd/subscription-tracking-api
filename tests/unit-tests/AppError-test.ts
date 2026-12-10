import { describe, it, expect } from "vitest";
import AppError from "../../src/utils/AppError.util.js";

describe("AppError", () => {
  it("sets statusCode and message", () => {
    const err = new AppError(404, "Not found");
    expect(err.statusCode).toBe(404);
    expect(err.message).toBe("Not found");
  });

  it("sets status to 'fail' for 4xx codes", () => {
    expect(new AppError(400, "bad").status).toBe("fail");
    expect(new AppError(401, "unauth").status).toBe("fail");
    expect(new AppError(403, "forbidden").status).toBe("fail");
    expect(new AppError(404, "nf").status).toBe("fail");
    expect(new AppError(409, "conflict").status).toBe("fail");
    expect(new AppError(422, "unprocessable").status).toBe("fail");
  });

  it("sets status to 'error' for 5xx codes", () => {
    expect(new AppError(500, "ise").status).toBe("error");
    expect(new AppError(503, "unavail").status).toBe("error");
  });

  it("isOperational is always true", () => {
    expect(new AppError(400, "x").isOperational).toBe(true);
    expect(new AppError(500, "x").isOperational).toBe(true);
  });

  it("is an instance of Error", () => {
    expect(new AppError(400, "x")).toBeInstanceOf(Error);
  });

  it("has a stack trace", () => {
    const err = new AppError(500, "crash");
    expect(err.stack).toBeDefined();
  });

  it("falls back to 500 when statusCode is falsy", () => {
    const err = new AppError(0, "zero code");
    expect(err.statusCode).toBe(500);
  });
});

