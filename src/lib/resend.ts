import { env } from "../config/env.js";
import { Resend } from "resend";

export const resend = new Resend(env.RESEND_KEY);
