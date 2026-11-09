import bcrypt from "bcrypt";
import { prisma } from "../../lib/prisma.js";
import AppError from "../../utils/AppError.util.js";
import type {
  AdminCreateUserInput,
  UpdateUserInput,
} from "../../schemas/user-schema.js";

const SAFE = { password: true } as const;

export const createUserService = async (input: AdminCreateUserInput) => {
  const password = await bcrypt.hash(input.password, 12);

  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      password,
      ...(input.role ? { role: input.role } : {}),
    },
    omit: SAFE,
  });
};

export const getAllUsersService = async ({
  skip = 0,
  take = 20,
}: { skip?: number; take?: number } = {}) => {
  return prisma.user.findMany({
    skip: Math.max(0, skip),
    take: Math.min(Math.max(1, take), 100),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    omit: SAFE,
  });
};

export const getUserByIdService = async (id: string) => {
  const user = await prisma.user.findUnique({ where: { id }, omit: SAFE });
  if (!user) throw new AppError(404, "User not found");
  return user;
};

export const updateUserService = async (id: string, data: UpdateUserInput) => {
  return prisma.user.update({ where: { id }, data, omit: SAFE });
};

export const deleteUserService = async (id: string) => {
  await prisma.user.delete({ where: { id } });
};
