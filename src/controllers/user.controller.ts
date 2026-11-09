import type { Request, Response } from "express";
import {
  createUserService,
  deleteUserService,
  getAllUsersService,
  getUserByIdService,
  updateUserService,
} from "../services/user-service/userService.js";
import type {
  AdminCreateUserInput,
  UpdateUserInput,
} from "../schemas/user-schema.js";

// ─── Current user (/users/me) ────────────────────────────────────────────────

export const getMe = async (req: Request, res: Response) => {
  const user = await getUserByIdService(req.user.id);

  return res.status(200).json({ success: true, data: user });
};

export const updateMe = async (req: Request, res: Response) => {
  const body = (res.locals.validated?.body ?? req.body) as UpdateUserInput;
  const user = await updateUserService(req.user.id, body);

  return res.status(200).json({
    success: true,
    message: "User updated successfully",
    data: user,
  });
};

export const deleteMe = async (req: Request, res: Response) => {
  await deleteUserService(req.user.id);

  return res.status(200).json({
    success: true,
    message: "Account deleted successfully",
  });
};

// ─── Admin (/users, /users/:id) ──────────────────────────────────────────────

export const createUser = async (req: Request, res: Response) => {
  const body = (res.locals.validated?.body ?? req.body) as AdminCreateUserInput;
  const user = await createUserService(body);

  return res.status(201).json({
    success: true,
    message: "User created successfully",
    data: user,
  });
};

export const getAllUsers = async (req: Request, res: Response) => {
  const skip = Number(req.query["skip"]) || 0;
  const take = Number(req.query["take"]) || 20;

  const users = await getAllUsersService({ skip, take });

  return res.status(200).json({ success: true, data: users });
};

export const getUserById = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  const user = await getUserByIdService(req.params.id);

  return res.status(200).json({ success: true, data: user });
};

export const deleteUser = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  await deleteUserService(req.params.id);

  return res.status(200).json({
    success: true,
    message: "User deleted successfully",
  });
};
