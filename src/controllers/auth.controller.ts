import { env } from "../config/env.js";
import { type Request, type Response } from "express";
import type { SignUpInput, SignInInput } from "../schemas/auth.schema.js";
import signUpService from "../services/auth-service/sign-up.service.js";
import signInService from "../services/auth-service/sign-in.service.js";
import AppError from "../utils/AppError.util.js";
import { hashToken } from "../utils/issue-refreshToken.js";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { prisma } from "../lib/prisma.js";

const isProd = process.env.NODE_ENV === "production";
const REFRESH_PATH = "/auth";


const accessCookie = {
  httpOnly: true,
  secure: isProd,
  sameSite: "lax",
  maxAge: 30 * 60 * 1000,
} as const;

const refreshCookie = {
  httpOnly: true,
  secure: isProd,
  sameSite: "strict",
  path: REFRESH_PATH,
  maxAge: 7 * 24 * 60 * 60 * 1000,
} as const;

const signUp = async (req: Request<{}, {}, SignUpInput>, res: Response) => {
  const { accessToken, refreshToken, user } = await signUpService(req.body, {
    userAgent: req.headers["user-agent"] ?? null,
    ip: req.ip ?? null,
  });

  return res
    .cookie("accessToken", accessToken, accessCookie)
    .cookie("refreshToken", refreshToken, refreshCookie)
    .status(201)
    .json({ success: true, data: user });
};

const signIn = async (req: Request<{}, {}, SignInInput>, res: Response) => {
  const { accessToken, refreshToken } = await signInService(req.body, {
    userAgent: req.headers["user-agent"] ?? null,
    ip: req.ip ?? null,
  });

  return res
    .cookie("accessToken", accessToken, accessCookie)
    .cookie("refreshToken", refreshToken, refreshCookie)
    .status(200)
    .json({ success: true, message: "Logged in successfully" });
};

const refresh = async (req: Request, res: Response) => {
  const oldToken = req.cookies?.refreshToken;

  if (!oldToken) {
    throw new AppError(401, "Refresh token missing");
  }


  const oldTokenHash = hashToken(oldToken);

  const storedToken = await prisma.refreshToken.findUnique({
    where: {
      tokenHash: oldTokenHash,
    },
  });

  if (!storedToken) {
    res.clearCookie("refreshToken", refreshCookie);
    throw new AppError(401, "Invalid refresh token");
  }

  const now = new Date();

  if (storedToken.revokedAt || storedToken.expiresAt <= now) {
    res.clearCookie("refreshToken", refreshCookie);
    throw new AppError(401, "Refresh token expired or revoked");
  }

  const newRefreshToken = crypto.randomBytes(48).toString("hex");
  const newRefreshTokenHash = hashToken(newRefreshToken);

  const accessToken = jwt.sign(
    { sub: storedToken.userId },
    env.JWT_SECRET,
    { expiresIn: "15m" },
  );

  await prisma.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: {
        id: storedToken.id,
        revokedAt: null,
        expiresAt: {
          gt: now,
        },
      },
      data: {
        revokedAt: now,
      },
    });

    if (revoked.count !== 1) {
      throw new AppError(401, "Refresh token already used");
    }

    await tx.refreshToken.create({
      data: {
        tokenHash: newRefreshTokenHash,
        userId: storedToken.userId,
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        userAgent: req.get("user-agent") ?? null,
        ip: req.ip ?? null,
      },
    });
  });

  return res
    .cookie("accessToken", accessToken, accessCookie)
    .cookie("refreshToken", newRefreshToken, refreshCookie)
    .status(200)
    .json({
      success: true,
      message: "Token refreshed successfully",
    });
};

const signOut = async (req: Request, res: Response) => {

  const token = req.cookies?.refreshToken;
  if (token) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  return res
    .clearCookie("accessToken", { path: "/" })
    .clearCookie("refreshToken", { path: REFRESH_PATH })
    .status(200)
    .json({ success: true, message: "Logged out successfully" });
};

export { signUp, signIn, signOut, refresh };
