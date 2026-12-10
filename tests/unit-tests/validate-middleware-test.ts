import { describe, it, expect, vi } from "vitest";
import { z } from "zod";
import type { Request, Response, NextFunction } from "express";
import { validate } from "../../src/middlewares/validate.js";

function makeReq(overrides: Partial<Request> = {}): Request {
  return {
    body: {},
    params: {},
    query: {},
    headers: {},
    ...overrides,
  } as unknown as Request;
}

function makeRes(): { res: Response; json: ReturnType<typeof vi.fn>; status: ReturnType<typeof vi.fn> } {
  const json = vi.fn().mockReturnThis();
  const status = vi.fn().mockReturnValue({ json });
  const res = { status, locals: {} } as unknown as Response;
  return { res, json, status };
}

describe("validate middleware", () => {
  const schema = z.object({ name: z.string().min(1) });

  it("calls next() when validation passes", () => {
    const req = makeReq({ body: { name: "Alice" } });
    const { res } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ body: schema })(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("returns 400 and does not call next() when validation fails", () => {
    const req = makeReq({ body: { name: "" } });
    const { res, status, json } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ body: schema })(req, res, next);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("returns field-level errors", () => {
    const req = makeReq({ body: {} });
    const { res, json } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ body: schema })(req, res, next);

    const payload = json.mock.calls[0]?.[0] as { errors: { field: string; message: string }[] };
    expect(payload.errors).toBeInstanceOf(Array);
    expect(payload.errors.length).toBeGreaterThan(0);
  });

  it("validates params schema independently", () => {
    const paramsSchema = z.object({ id: z.string().uuid() });
    const req = makeReq({ params: { id: "not-a-uuid" } as never });
    const { res, status } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ params: paramsSchema })(req, res, next);

    expect(status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it("stores parsed data on res.locals.validated", () => {
    const req = makeReq({ body: { name: "Bob" } });
    const { res } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ body: schema })(req, res, next);

    expect((res.locals as Record<string, unknown>)["validated"]).toEqual({
      body: { name: "Bob" },
    });
  });

  it("coerces data and writes it back to req", () => {
    const coerceSchema = z.object({ date: z.coerce.date() });
    const req = makeReq({ body: { date: "2025-01-15" } });
    const { res } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ body: coerceSchema })(req, res, next);

    expect((req.body as { date: unknown }).date).toBeInstanceOf(Date);
  });

  it("skips keys with no schema provided", () => {
    const req = makeReq({ body: { name: "Alice" }, params: { id: "bad" } as never });
    const { res } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ body: schema })(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("validates multiple keys and fails on the first bad one", () => {
    const paramsSchema = z.object({ id: z.string().uuid() });
    const req = makeReq({ body: { name: "Alice" }, params: { id: "bad-uuid" } as never });
    const { res, status } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ body: schema, params: paramsSchema })(req, res, next);

    expect(status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it("validates query and headers schemas", () => {
    const querySchema = z.object({ page: z.coerce.number().int().positive() });
    const headersSchema = z.object({ "x-api-key": z.string().min(1) });
    const req = makeReq({
      query: { page: "2" } as never,
      headers: { "x-api-key": "secret" } as never,
    });
    const { res } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ query: querySchema, headers: headersSchema })(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect((req.query as Record<string, unknown>)["page"]).toBe(2);
    expect((res.locals as Record<string, unknown>)["validated"]).toEqual({
      query: { page: 2 },
      headers: { "x-api-key": "secret" },
    });
  });

  it("preserves prior res.locals.validated entries across chained validate calls", () => {
    const paramsSchema = z.object({ id: z.string().min(1) });
    const req = makeReq({ body: { name: "Alice" }, params: { id: "123" } as never });
    const { res } = makeRes();
    const next: NextFunction = vi.fn();

    validate({ params: paramsSchema })(req, res, next);
    validate({ body: schema })(req, res, next);

    expect((res.locals as Record<string, unknown>)["validated"]).toEqual({
      params: { id: "123" },
      body: { name: "Alice" },
    });
  });
});

