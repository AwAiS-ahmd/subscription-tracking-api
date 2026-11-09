import express from "express";
import {
  createUser,
  deleteUser,
  deleteMe,
  getAllUsers,
  getMe,
  getUserById,
  updateMe,
} from "../controllers/user.controller.js";
import { authenticate } from "../middlewares/auth-middleware.js";
import { protect } from "../middlewares/RBA.js";
import { validate } from "../middlewares/validate.js";
import {
  adminCreateUserSchema,
  updateUserSchema,
} from "../schemas/user-schema.js";

const userRouter = express.Router();

userRouter.use(authenticate);

// Current user (static paths first)
userRouter.get("/me", getMe);
userRouter.patch("/me", validate({ body: updateUserSchema }), updateMe);
userRouter.delete("/me", deleteMe);

// Admin only
userRouter.get("/", protect("ADMIN"), getAllUsers);
userRouter.post(
  "/",
  protect("ADMIN"),
  validate({ body: adminCreateUserSchema }),
  createUser,
);
userRouter.get("/:id", protect("ADMIN"), getUserById);
userRouter.delete("/:id", protect("ADMIN"), deleteUser);

export default userRouter;
