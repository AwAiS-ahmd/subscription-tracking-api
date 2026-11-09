import { prisma } from "../../lib/prisma.js";
import bcrypt from "bcrypt";
import type { SignUpInput } from "../../schemas/auth.schema.js";
import AppError from "../../utils/AppError.util.js";
import jwt from "jsonwebtoken";
import { issueRefreshToken, type TokenMeta } from "../../utils/issue-refreshToken.js";
import { env } from "../../config/env.js"

const signUpService = async (userData: SignUpInput, meta: TokenMeta) => {
  const existingUser = await prisma.user.findUnique({
    where: { email: userData.email },
  });

  if (existingUser) {
    throw new AppError(409, "User already exists.");
  }

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(userData.password, salt);

  const user = await prisma.user.create({
    data: {
      name: userData.name,
      email: userData.email,
      password: hashedPassword,
    },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      role: true,
    },
  });

  const accessToken = jwt.sign(
    { id: user.id, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.EXPIRES_IN as unknown as number },
  );
  const refreshToken = await issueRefreshToken(user.id, meta)



  return { user, accessToken, refreshToken };
};

export default signUpService;
