import type { Request, Response, NextFunction } from "express";
import { Role } from "../generated/prisma/enums.js";
import AppError from "../utils/AppError.util.js";

export const protect = (...allowedRoles: Role[]) => {
  const allowed = new Set<string>(allowedRoles);

  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new AppError(401, "Authentication required");
    if (!allowed.has(req.user.role))
      throw new AppError(403, "You are not authorized to perform this action");
    next();
  };
};
