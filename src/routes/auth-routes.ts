import express from "express";
import { signUp, signIn, signOut,refresh } from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.js";
import { signUpSchema, signInSchema, } from "../schemas/auth.schema.js";

const authRouter = express.Router();

authRouter.post("/sign-up", validate({ body: signUpSchema }), signUp);
authRouter.post("/sign-in", validate({ body: signInSchema }), signIn);
authRouter.post("/sign-out", signOut);
authRouter.post("/refresh", refresh);


export default authRouter;
