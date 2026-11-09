import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type {
  CreateSubscriptionInput,
  UpdateSubscriptionInput,
} from "../../schemas/subscription.schema.js";
import { calculateNextRenewalDate } from "../../utils/date.util.js";
import AppError from "../../utils/AppError.util.js";

// ─── Create ───────────────────────────────────────────────────
export const createSubService = async (
  data: CreateSubscriptionInput,
  userId: string,
) => {
  return prisma.subscription.create({
    data: {
      ...data,
      userId,
      renewalDate: calculateNextRenewalDate(data.startDate, data.frequency),
    },
  });
};

// ─── Read (owner's own list) ───────────────────────────────────────────────────

export const getSubService = async (userId: string) => {
  return prisma.subscription.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
};

// ─── Read by id (ownership-checked) ──────────────────────────────────────────

export const getSubByIdService = async (
  id: string,
  userId: string,
  isAdmin: boolean,
) => {
  const subscription = await prisma.subscription.findUnique({ where: { id } });

  if (!subscription) throw new AppError(404, "Subscription not found");
  if (!isAdmin && subscription.userId !== userId)
    throw new AppError(403, "Forbidden");

  return subscription;
};

// ─── Update (ownership-checked) ───────────────────────────────────────────────

export const updateSubService = async (
  id: string,
  userId: string,
  data: UpdateSubscriptionInput,
) => {
  const subscription = await prisma.subscription.findUnique({ where: { id } });

  if (!subscription) throw new AppError(404, "Subscription not found");
  if (subscription.userId !== userId) throw new AppError(403, "Forbidden");

  
  const cleanData = Object.fromEntries(
    Object.entries(data).filter(([, v]) => v !== undefined),
  ) as Prisma.SubscriptionUncheckedUpdateInput;


  if (
    data.frequency !== undefined &&
    data.frequency !== subscription.frequency
  ) {
    cleanData.renewalDate = calculateNextRenewalDate(
      subscription.startDate,
      data.frequency,
    );
  }

  return prisma.subscription.update({
    where: { id },
    data: cleanData,
  });
};
// ─── Delete (ownership-checked) ───────────────────────────────────────────────

export const deleteSubService = async (id: string, userId: string) => {
  const subscription = await prisma.subscription.findUnique({ where: { id } });

  if (!subscription) throw new AppError(404, "Subscription not found");
  if (subscription.userId !== userId) throw new AppError(403, "Forbidden");

  await prisma.subscription.delete({ where: { id } });
};

// ─── Admin: Get all (paginated) ────────────────────────────────────────────────

type PaginationParams = {
  skip?: number;
  take?: number;
  order?: "asc" | "desc";
};

export const getAllSubsService = async ({
  skip = 0,
  take = 20,
  order = "desc",
}: PaginationParams = {}) => {
  return prisma.subscription.findMany({
    skip: Math.max(0, skip),
    take: Math.min(take, 100), // hard cap at 100
    orderBy: { createdAt: order },
    include: {
      user: {
        select: { id: true, name: true, email: true },
      },
    },
  });
};

// ─── Cancel (ownership-checked) ───────────────────────────────────────────────

export const cancelSubService = async (id: string, userId: string) => {
  const subscription = await prisma.subscription.findUnique({ where: { id } });

  if (!subscription) throw new AppError(404, "Subscription not found");
  if (subscription.userId !== userId) throw new AppError(403, "Forbidden");
  if (subscription.status === "CANCELLED")
    throw new AppError(400, "Subscription is already cancelled");

  return prisma.subscription.update({
    where: { id },
    data: { status: "CANCELLED" },
  });
};
