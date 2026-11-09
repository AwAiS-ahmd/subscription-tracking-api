import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import bcrypt from "bcrypt";
import type { SignInInput } from "../../schemas/auth.schema.js";
import AppError from "../../utils/AppError.util.js";
import jwt from "jsonwebtoken";
import { issueRefreshToken, type TokenMeta } from "../../utils/issue-refreshToken.js";


const signInService = async (userData: SignInInput, meta: TokenMeta) => {
  const isUser = await prisma.user.findUnique({
    where: { email: userData.email },
    select: {
      id: true,
      name: true,
      email: true,
      password: true,
      createdAt: true,
      role: true,
    },
  });
  if (!isUser) {
    throw new AppError(401, "Invalid email or password");
  }
  const isValid = await bcrypt.compare(userData.password, isUser.password);
  if (!isValid) {
    throw new AppError(401, "Invalid email or password");
  }

  const accessToken = jwt.sign(
    { id: isUser.id, role: isUser.role },
    env.JWT_SECRET,
    {
      expiresIn: env.EXPIRES_IN as unknown as number,
    },
  );
  const refreshToken = await issueRefreshToken(isUser.id, meta)
  const { password, ...user } = isUser;

  return { accessToken, refreshToken, user };
};

export default signInService;
