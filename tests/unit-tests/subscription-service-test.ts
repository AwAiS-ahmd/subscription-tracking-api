import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import {
  createSubService,
  getSubByIdService,
  updateSubService,
  deleteSubService,
  cancelSubService,
  getAllSubsService,
  getSubService,
} from "../../src/services/subscription-service.ts/subscriptionService.js";
import { calculateNextRenewalDate } from "../../src/utils/date.js";

vi.mock("../../src/lib/prisma.js", () => ({
  prisma: {
    subscription: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock("../../src/utils/date.js", () => ({
  calculateNextRenewalDate: vi.fn(() => new Date("2026-01-01T00:00:00.000Z")),
}));

const mockCreate = vi.mocked(prisma.subscription.create);
const mockFindUnique = vi.mocked(prisma.subscription.findUnique);
const mockFindMany = vi.mocked(prisma.subscription.findMany);
const mockUpdate = vi.mocked(prisma.subscription.update);
const mockDelete = vi.mocked(prisma.subscription.delete);
const mockCalcRenewal = vi.mocked(calculateNextRenewalDate);

const baseSub = {
  id: "sub-1",
  userId: "user-1",
  name: "Netflix",
  price: 9.99 as unknown as import("@prisma/client/runtime/client").Decimal,
  currency: "USD" as const,
  frequency: "MONTHLY" as const,
  category: "ENTERTAINMENT" as const,
  paymentMethod: "CARD" as const,
  status: "ACTIVE" as const,
  startDate: new Date("2025-01-01T00:00:00.000Z"),
  renewalDate: new Date("2025-02-01T00:00:00.000Z"),
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createSubService", () => {
  it("computes renewalDate from startDate and frequency and creates subscription", async () => {
    const input = {
      name: "Netflix",
      price: 9.99,
      currency: "USD" as const,
      frequency: "MONTHLY" as const,
      category: "ENTERTAINMENT" as const,
      paymentMethod: "CARD" as const,
      startDate: new Date("2025-01-01T00:00:00.000Z"),
    };
    const expectedRenewal = new Date("2026-01-01T00:00:00.000Z");
    mockCalcRenewal.mockReturnValue(expectedRenewal);
    mockCreate.mockResolvedValue({ ...baseSub, renewalDate: expectedRenewal });

    const result = await createSubService(input, "user-1");

    expect(mockCalcRenewal).toHaveBeenCalledWith(input.startDate, "MONTHLY");
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        ...input,
        userId: "user-1",
        renewalDate: expectedRenewal,
      },
    });
    expect(result.renewalDate).toEqual(expectedRenewal);
  });
});

describe("getSubService", () => {
  it("returns subscriptions for the given userId", async () => {
    mockFindMany.mockResolvedValue([baseSub]);

    const result = await getSubService("user-1");

    expect(mockFindMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: { createdAt: "desc" },
    });
    expect(result).toEqual([baseSub]);
  });

  it("returns empty array when user has no subscriptions", async () => {
    mockFindMany.mockResolvedValue([]);
    expect(await getSubService("user-nobody")).toEqual([]);
  });
});

describe("getSubByIdService", () => {
  it("returns subscription when owner accesses it", async () => {
    mockFindUnique.mockResolvedValue(baseSub);

    const result = await getSubByIdService("sub-1", "user-1", false);

    expect(result).toEqual(baseSub);
  });

  it("throws 404 when subscription does not exist", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(getSubByIdService("missing", "user-1", false)).rejects.toMatchObject({
      statusCode: 404,
      message: "Subscription not found",
    });
  });

  it("throws 403 when non-owner non-admin tries to access", async () => {
    mockFindUnique.mockResolvedValue(baseSub);

    await expect(getSubByIdService("sub-1", "other-user", false)).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("allows admin to access any subscription", async () => {
    mockFindUnique.mockResolvedValue(baseSub);

    const result = await getSubByIdService("sub-1", "admin-user", true);

    expect(result).toEqual(baseSub);
  });
});

describe("updateSubService", () => {
  it("updates subscription when owner requests", async () => {
    mockFindUnique.mockResolvedValue(baseSub);
    mockUpdate.mockResolvedValue({ ...baseSub, name: "Hulu" });

    const result = await updateSubService("sub-1", "user-1", { name: "Hulu" });

    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "sub-1" },
      data: { name: "Hulu" },
    });
    expect(result.name).toBe("Hulu");
  });

  it("throws 404 when subscription does not exist", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(updateSubService("missing", "user-1", { name: "X" })).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("throws 403 when non-owner tries to update", async () => {
    mockFindUnique.mockResolvedValue(baseSub);

    await expect(updateSubService("sub-1", "other-user", { name: "X" })).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("strips undefined values before updating", async () => {
    mockFindUnique.mockResolvedValue(baseSub);
    mockUpdate.mockResolvedValue(baseSub);

    await updateSubService("sub-1", "user-1", { name: undefined, price: 14.99 } as never);

    const updateCall = mockUpdate.mock.calls[0]?.[0];
    expect(updateCall?.data).not.toHaveProperty("name");
    expect((updateCall?.data as Record<string, unknown>)["price"]).toBe(14.99);
  });

  it("recalculates renewalDate when frequency changes", async () => {
    const newRenewal = new Date("2026-06-01T00:00:00.000Z");
    mockFindUnique.mockResolvedValue(baseSub);
    mockCalcRenewal.mockReturnValue(newRenewal);
    mockUpdate.mockResolvedValue({ ...baseSub, frequency: "YEARLY", renewalDate: newRenewal });

    await updateSubService("sub-1", "user-1", { frequency: "YEARLY" });

    expect(mockCalcRenewal).toHaveBeenCalledWith(baseSub.startDate, "YEARLY");
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "sub-1" },
      data: { frequency: "YEARLY", renewalDate: newRenewal },
    });
  });

  it("does not recalculate renewalDate when frequency is unchanged", async () => {
    mockFindUnique.mockResolvedValue(baseSub);
    mockUpdate.mockResolvedValue(baseSub);

    await updateSubService("sub-1", "user-1", { frequency: "MONTHLY" });

    expect(mockCalcRenewal).not.toHaveBeenCalled();
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "sub-1" },
      data: { frequency: "MONTHLY" },
    });
  });
});

describe("deleteSubService", () => {
  it("deletes subscription when owner requests", async () => {
    mockFindUnique.mockResolvedValue(baseSub);
    mockDelete.mockResolvedValue(baseSub);

    await deleteSubService("sub-1", "user-1");

    expect(mockDelete).toHaveBeenCalledWith({ where: { id: "sub-1" } });
  });

  it("throws 404 when subscription does not exist", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(deleteSubService("missing", "user-1")).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("throws 403 when non-owner tries to delete", async () => {
    mockFindUnique.mockResolvedValue(baseSub);

    await expect(deleteSubService("sub-1", "other-user")).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(mockDelete).not.toHaveBeenCalled();
  });
});

describe("cancelSubService", () => {
  it("cancels an active subscription", async () => {
    mockFindUnique.mockResolvedValue(baseSub);
    mockUpdate.mockResolvedValue({ ...baseSub, status: "CANCELLED" });

    const result = await cancelSubService("sub-1", "user-1");

    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "sub-1" },
      data: { status: "CANCELLED" },
    });
    expect(result.status).toBe("CANCELLED");
  });

  it("throws 404 when subscription does not exist", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(cancelSubService("missing", "user-1")).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("throws 403 when non-owner tries to cancel", async () => {
    mockFindUnique.mockResolvedValue(baseSub);

    await expect(cancelSubService("sub-1", "other-user")).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("throws 400 when subscription is already cancelled", async () => {
    mockFindUnique.mockResolvedValue({ ...baseSub, status: "CANCELLED" });

    await expect(cancelSubService("sub-1", "user-1")).rejects.toMatchObject({
      statusCode: 400,
      message: "Subscription is already cancelled",
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe("getAllSubsService", () => {
  it("uses default pagination when no args given", async () => {
    mockFindMany.mockResolvedValue([]);

    await getAllSubsService();

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 20, orderBy: { createdAt: "desc" } }),
    );
  });

  it("caps take at 100", async () => {
    mockFindMany.mockResolvedValue([]);

    await getAllSubsService({ take: 999 });

    const call = mockFindMany.mock.calls[0]?.[0];
    expect(call?.take).toBe(100);
  });

  it("clamps negative skip to 0", async () => {
    mockFindMany.mockResolvedValue([]);

    await getAllSubsService({ skip: -5 });

    const call = mockFindMany.mock.calls[0]?.[0];
    expect(call?.skip).toBe(0);
  });

  it("respects asc order", async () => {
    mockFindMany.mockResolvedValue([]);

    await getAllSubsService({ order: "asc" });

    const call = mockFindMany.mock.calls[0]?.[0];
    expect(call?.orderBy).toEqual({ createdAt: "asc" });
  });

  it("includes user relation", async () => {
    mockFindMany.mockResolvedValue([]);

    await getAllSubsService();

    const call = mockFindMany.mock.calls[0]?.[0];
    expect(call?.include).toMatchObject({ user: { select: { id: true, name: true, email: true } } });
  });
});
