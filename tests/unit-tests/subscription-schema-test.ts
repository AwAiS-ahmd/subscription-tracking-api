import { describe, it, expect } from "vitest";
import {
  createSubscriptionSchema,
  updateSubscriptionSchema,
} from "../../src/schemas/subscription.schema.js";

const validCreate = {
  name: "Netflix",
  price: 9.99,
  currency: "USD",
  frequency: "MONTHLY",
  category: "ENTERTAINMENT",
  paymentMethod: "CARD",
  startDate: "2025-01-01",
};

describe("createSubscriptionSchema", () => {
  it("accepts a valid payload and coerces startDate to Date", () => {
    const r = createSubscriptionSchema.safeParse(validCreate);
    expect(r.success).toBe(true);
    expect(r.data?.startDate).toBeInstanceOf(Date);
  });

  it("rejects empty name", () => {
    const r = createSubscriptionSchema.safeParse({ ...validCreate, name: "" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/required/i);
  });

  it("rejects zero price", () => {
    const r = createSubscriptionSchema.safeParse({ ...validCreate, price: 0 });
    expect(r.success).toBe(false);
  });

  it("rejects negative price", () => {
    const r = createSubscriptionSchema.safeParse({ ...validCreate, price: -5 });
    expect(r.success).toBe(false);
  });

  it("rejects invalid currency", () => {
    const r = createSubscriptionSchema.safeParse({ ...validCreate, currency: "GBP" });
    expect(r.success).toBe(false);
  });

  it("rejects invalid frequency", () => {
    const r = createSubscriptionSchema.safeParse({ ...validCreate, frequency: "DAILY" });
    expect(r.success).toBe(false);
  });

  it("rejects invalid category", () => {
    const r = createSubscriptionSchema.safeParse({ ...validCreate, category: "FOOD" });
    expect(r.success).toBe(false);
  });

  it("rejects invalid paymentMethod", () => {
    const r = createSubscriptionSchema.safeParse({ ...validCreate, paymentMethod: "CRYPTO" });
    expect(r.success).toBe(false);
  });

  it("rejects an invalid startDate string", () => {
    const r = createSubscriptionSchema.safeParse({ ...validCreate, startDate: "not-a-date" });
    expect(r.success).toBe(false);
  });

  it("rejects extra unknown fields (strict)", () => {
    const r = createSubscriptionSchema.safeParse({ ...validCreate, extra: "x" });
    expect(r.success).toBe(false);
  });

  it("rejects missing required fields", () => {
    expect(createSubscriptionSchema.safeParse({}).success).toBe(false);
  });

  it("accepts all valid currency values", () => {
    for (const currency of ["USD", "EUR", "PKR"]) {
      expect(createSubscriptionSchema.safeParse({ ...validCreate, currency }).success).toBe(true);
    }
  });

  it("accepts all valid frequency values", () => {
    for (const frequency of ["WEEKLY", "MONTHLY", "YEARLY"]) {
      expect(createSubscriptionSchema.safeParse({ ...validCreate, frequency }).success).toBe(true);
    }
  });

  it("accepts all valid paymentMethod values", () => {
    for (const paymentMethod of ["CARD", "PAYPAL", "BANK_TRANSFER", "EASYPAISA"]) {
      expect(createSubscriptionSchema.safeParse({ ...validCreate, paymentMethod }).success).toBe(true);
    }
  });
});

describe("updateSubscriptionSchema", () => {
  it("accepts a single field update", () => {
    expect(updateSubscriptionSchema.safeParse({ name: "Hulu" }).success).toBe(true);
  });

  it("accepts multiple field update", () => {
    expect(
      updateSubscriptionSchema.safeParse({ name: "Hulu", price: 14.99 }).success,
    ).toBe(true);
  });

  it("rejects an empty object (at least one field required)", () => {
    const r = updateSubscriptionSchema.safeParse({});
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/At least one field/i);
  });

  it("does not accept startDate (omitted from schema)", () => {
    const r = updateSubscriptionSchema.safeParse({ startDate: "2025-01-01" });
    expect(r.success).toBe(false);
  });

  it("rejects extra unknown fields (strict)", () => {
    const r = updateSubscriptionSchema.safeParse({ name: "X", extra: "y" });
    expect(r.success).toBe(false);
  });

  it("rejects invalid currency in update", () => {
    const r = updateSubscriptionSchema.safeParse({ currency: "GBP" });
    expect(r.success).toBe(false);
  });

  it("rejects negative price in update", () => {
    const r = updateSubscriptionSchema.safeParse({ price: -1 });
    expect(r.success).toBe(false);
  });
});

