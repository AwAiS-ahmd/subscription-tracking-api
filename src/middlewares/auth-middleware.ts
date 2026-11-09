import { env } from "../config/env.js"
import type { Request, Response, NextFunction } from "express";
import type { JwtPayload } from "../types/auth-type.js";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import AppError from "../utils/AppError.util.js";

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { accessToken } = req.cookies;
  if (!accessToken) throw new AppError(401, "Unauthorize");


  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(accessToken, env.JWT_SECRET) as JwtPayload;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new AppError(401, "Unauthorized: Access token expired");
    }
    throw new AppError(401, "Unauthorized: Invalid access token");
  }
  const { id } = decoded;

  const user = await prisma.user.findUnique({
    where: { id: id, },
    omit: { password: true },
  });
  if (!user) throw new AppError(401, "Unauthorize");
  req.user = user;
  next();
};
