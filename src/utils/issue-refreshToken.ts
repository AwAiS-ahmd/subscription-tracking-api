
import crypto from "node:crypto";
import { prisma } from "../lib/prisma.js";

export type TokenMeta = {
  userAgent: string | null;
  ip: string | null;
};

const REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

export const hashToken = (token: string): string => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

export async function issueRefreshToken(
  userId: string,
  meta: TokenMeta
) {
  const token = crypto.randomBytes(48).toString("hex");

  await prisma.refreshToken.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL),
      ...meta,
    },
  });

  return token;
}
