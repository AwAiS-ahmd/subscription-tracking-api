import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

type RequestSchemas = {
  body?: z.ZodType;
  params?: z.ZodType;
  query?: z.ZodType;
  headers?: z.ZodType;
};

export const validate =
  (schemas: RequestSchemas) =>
  (req: Request, res: Response, next: NextFunction) => {
    for (const key of ["body", "params", "query", "headers"] as const) {
      const schema = schemas[key];

      if (!schema) continue;

      const result = schema.safeParse(req[key]);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${key}`,
          errors: result.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      (req as unknown as Record<string, unknown>)[key] = result.data;
      res.locals.validated ??= {};
      res.locals.validated[key] = result.data;
    }

    next();
  };