// middlewares/strictAuthLimiter.ts
import { aj } from "../lib/arcjet.js";
import type { Request, Response, NextFunction } from "express";
import AppError from "../utils/AppError.util.js";

export const strictAuthLimiter = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  const decision = await aj.protect(req, { requested: 1 });

  if (decision.isErrored()) {
    console.error("Arcjet error:", decision.reason.message);
    return next();
  }

  if (decision.isDenied()) {
    throw new AppError(429, "Too many attempts, try again later");
  }

  next();
};
