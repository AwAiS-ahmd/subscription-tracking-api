import { describe, it, expect } from "vitest";
import {
  updateUserSchema,
  adminCreateUserSchema,
  userIdParamSchema,
} from "../../src/schemas/user-schema.js";

describe("updateUserSchema", () => {
  it("accepts valid name and trims whitespace", () => {
    const r = updateUserSchema.safeParse({ name: "  Alice  " });
    expect(r.success).toBe(true);
    expect(r.data?.name).toBe("Alice");
  });

  it("rejects whitespace-only name shorter than 2 chars after trim", () => {
    expect(updateUserSchema.safeParse({ name: "  A  " }).success).toBe(false);
  });

  it("rejects name exceeding 100 chars", () => {
    expect(updateUserSchema.safeParse({ name: "a".repeat(101) }).success).toBe(false);
  });

  it("accepts name of exactly 100 chars", () => {
    expect(updateUserSchema.safeParse({ name: "a".repeat(100) }).success).toBe(true);
  });

  it("rejects extra unknown fields (strict)", () => {
    expect(updateUserSchema.safeParse({ name: "Alice", role: "ADMIN" }).success).toBe(false);
  });
});

describe("adminCreateUserSchema", () => {
  const valid = { name: "Alice", email: "alice@example.com", password: "Secret1!" };

  it("accepts valid payload without role", () => {
    expect(adminCreateUserSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts valid payload with USER or ADMIN role", () => {
    expect(adminCreateUserSchema.safeParse({ ...valid, role: "USER" }).success).toBe(true);
    expect(adminCreateUserSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(true);
  });

  it("rejects invalid role", () => {
    expect(adminCreateUserSchema.safeParse({ ...valid, role: "SUPERADMIN" }).success).toBe(false);
  });

  it("rejects extra unknown fields (strict)", () => {
    expect(adminCreateUserSchema.safeParse({ ...valid, extra: true }).success).toBe(false);
  });
});

describe("userIdParamSchema", () => {
  it("accepts non-empty id", () => {
    expect(userIdParamSchema.safeParse({ id: "user-123" }).success).toBe(true);
  });

  it("rejects empty id", () => {
    expect(userIdParamSchema.safeParse({ id: "" }).success).toBe(false);
  });

  it("rejects missing id", () => {
    expect(userIdParamSchema.safeParse({}).success).toBe(false);
  });

  it("rejects extra params (strict)", () => {
    expect(userIdParamSchema.safeParse({ id: "1", extra: "2" }).success).toBe(false);
  });
});

