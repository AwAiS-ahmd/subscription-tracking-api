import express from "express";
import {
  createSub,
  getUserSubs,
  getAllSubs,
  getSubById,
  updateSub,
  deleteSub,
  cancelSub,
} from "../controllers/subscription.controller.js";
import { authenticate } from "../middlewares/auth-middleware.js";
import { protect } from "../middlewares/RBA.js";
import { validate } from "../middlewares/validate.js";
import {
  createSubscriptionSchema,
  updateSubscriptionSchema,
} from "../schemas/subscription.schema.js";

const subscriptionRouter = express.Router();

subscriptionRouter.use(authenticate)

subscriptionRouter.get("/admin/all", protect("ADMIN"), getAllSubs);

subscriptionRouter.get("/my", getUserSubs);

subscriptionRouter.post(
  "/",
  validate({ body: createSubscriptionSchema }),
  createSub,
);

subscriptionRouter.get("/:id", getSubById);

subscriptionRouter.patch(
  "/:id",
  validate({ body: updateSubscriptionSchema }),
  updateSub,
);

subscriptionRouter.delete("/:id", deleteSub);

subscriptionRouter.patch("/:id/cancel", cancelSub);

export default subscriptionRouter;
