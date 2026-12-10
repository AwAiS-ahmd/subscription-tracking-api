import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { protect } from "../../src/middlewares/RBA.js";
import AppError from "../../src/utils/AppError.util.js";
import { Role } from "../../src/generated/prisma/enums.js";

function makeReq(user?: Partial<Request["user"]>): Request {
  return { user } as unknown as Request;
}

const res = {} as Response;

describe("protect middleware", () => {
  it("calls next() when user has an allowed role", () => {
    const req = makeReq({ role: Role.ADMIN });
    const next: NextFunction = vi.fn();

    protect(Role.ADMIN)(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("throws 403 when user role is not in allowedRoles", () => {
    const req = makeReq({ role: Role.USER });
    const next: NextFunction = vi.fn();

    expect(() => protect(Role.ADMIN)(req, res, next)).toThrow(AppError);
    expect(() => protect(Role.ADMIN)(req, res, next)).toThrow("not authorized");
  });

  it("throws 403 with statusCode 403", () => {
    const req = makeReq({ role: Role.USER });
    let caught: AppError | undefined;
    try {
      protect(Role.ADMIN)(req, res, vi.fn());
    } catch (e) {
      caught = e as AppError;
    }
    expect(caught?.statusCode).toBe(403);
  });

  it("throws 401 when req.user is absent", () => {
    const req = makeReq(undefined);
    let caught: AppError | undefined;
    try {
      protect(Role.ADMIN)(req, res, vi.fn());
    } catch (e) {
      caught = e as AppError;
    }
    expect(caught?.statusCode).toBe(401);
  });

  it("allows multiple roles: accepts first", () => {
    const req = makeReq({ role: Role.USER });
    const next: NextFunction = vi.fn();

    protect(Role.ADMIN, Role.USER)(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("allows multiple roles: accepts second", () => {
    const req = makeReq({ role: Role.ADMIN });
    const next: NextFunction = vi.fn();

    protect(Role.USER, Role.ADMIN)(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("does not call next() on unauthorized role", () => {
    const req = makeReq({ role: Role.USER });
    const next: NextFunction = vi.fn();

    try { protect(Role.ADMIN)(req, res, next); } catch {}

    expect(next).not.toHaveBeenCalled();
  });
});

