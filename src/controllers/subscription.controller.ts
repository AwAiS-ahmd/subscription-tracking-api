import type { Request, Response } from "express";
import {
  createSubService,
  getSubService,
  getSubByIdService,
  updateSubService,
  deleteSubService,
  getAllSubsService,
  cancelSubService,
} from "../services/subscription-service.ts/subscriptionService.js";
import type {
  CreateSubscriptionInput,
  UpdateSubscriptionInput,
} from "../schemas/subscription.schema.js";
import { client } from "../lib/upstash-workflow.js";
import { env } from "../config/env.js";


// ─── Create a subscription ────────────────────────────────────────────────────
export const createSub = async (
  req: Request<{}, {}, CreateSubscriptionInput>,
  res: Response,
) => {
 
  const body = (res.locals.validated?.body ?? req.body) as CreateSubscriptionInput;

  const subscription = await createSubService(body, req.user.id);

  let workflowRunId: string | undefined;
  try {
    const result = await client.trigger({
      url: `${env.SERVER_URL}/api/v1/workflows/reminders`,
      body: { subscriptionId: subscription.id },
      retries: 3,
    });
    workflowRunId = result.workflowRunId;
    console.log("[Workflow] Triggered:", workflowRunId);
  } catch (err) {
    console.error(
      `[Workflow] Failed to trigger reminder for subscription ${subscription.id}:`,
      err,
    );
  }

  return res.status(201).json({
    success: true,
    message: "Subscription created successfully",
    data: {
      subscription,
      workflowRunId: workflowRunId ?? null,
    },
  });
};

// ─── Get the current user's own subscriptions ─────────────────────────────────

export const getUserSubs = async (req: Request, res: Response) => {
  const subscriptions = await getSubService(req.user.id);

  return res.status(200).json({
    success: true,
    data: subscriptions,
  });
};

// ─── Get a single subscription by id ─────────────────────────────────────────

export const getSubById = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  const isAdmin = req.user.role === "ADMIN";
  const subscription = await getSubByIdService(req.params.id, req.user.id, isAdmin);

  return res.status(200).json({
    success: true,
    data: subscription,
  });
};

// ─── Update a subscription ────────────────────────────────────────────────────

export const updateSub = async (
  req: Request<{ id: string }, {}, UpdateSubscriptionInput>,
  res: Response,
) => {
  // Read the coerced/validated body from res.locals (set by validate middleware)
  const body = (res.locals.validated?.body ?? req.body) as UpdateSubscriptionInput;

  const subscription = await updateSubService(
    req.params.id,
    req.user.id,
    body,
  );

  return res.status(200).json({
    success: true,
    message: "Subscription updated successfully",
    data: subscription,
  });
};

// ─── Delete a subscription ────────────────────────────────────────────────────

export const deleteSub = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  await deleteSubService(req.params.id, req.user.id);

  return res.status(200).json({
    success: true,
    message: "Subscription deleted successfully",
  });
};

// ─── Admin: Get all subscriptions (paginated) ─────────────────────────────────

export const getAllSubs = async (req: Request, res: Response) => {
  const skip = Number(req.query["skip"]) || 0;
  const take = Number(req.query["take"]) || 20;
  const order = req.query["order"] === "asc" ? "asc" : "desc";

  const subscriptions = await getAllSubsService({ skip, take, order });

  return res.status(200).json({
    success: true,
    data: subscriptions,
  });
};

// ─── Cancel a subscription ────────────────────────────────────────────────────

export const cancelSub = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  const subscription = await cancelSubService(req.params.id, req.user.id);

  return res.status(200).json({
    success: true,
    message: "Subscription cancelled successfully",
    data: subscription,
  });
};
