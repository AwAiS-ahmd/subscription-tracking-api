import { z } from "zod";
import { Role } from "../generated/prisma/client.js";
import { signUpSchema } from "./auth.schema.js";

export const updateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100),
  })
  .strict();

export const adminCreateUserSchema = signUpSchema
  .extend({ role: z.nativeEnum(Role).optional() })
  .strict();

export const userIdParamSchema = z.object({ id: z.string().min(1) }).strict();

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;
