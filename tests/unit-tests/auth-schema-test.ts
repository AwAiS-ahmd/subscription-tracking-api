import { describe, it, expect } from "vitest";
import { signUpSchema, signInSchema } from "../../src/schemas/auth.schema.js";

describe("signUpSchema", () => {
  const valid = { name: "Alice", email: "alice@example.com", password: "Secret1!" };

  it("accepts a valid payload", () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts name of exactly 2 characters", () => {
    expect(signUpSchema.safeParse({ ...valid, name: "Al" }).success).toBe(true);
  });

  it("rejects name shorter than 2 chars", () => {
    const r = signUpSchema.safeParse({ ...valid, name: "A" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/2 characters/);
  });

  it("rejects invalid email", () => {
    const r = signUpSchema.safeParse({ ...valid, email: "not-an-email" });
    expect(r.success).toBe(false);
  });

  it("rejects password shorter than 8 chars", () => {
    const r = signUpSchema.safeParse({ ...valid, password: "Sh0rt" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/8 characters/);
  });

  it("accepts password of exactly 8 chars with uppercase and digit", () => {
    expect(signUpSchema.safeParse({ ...valid, password: "Abcdef1!" }).success).toBe(true);
  });

  it("rejects password with no uppercase letter", () => {
    const r = signUpSchema.safeParse({ ...valid, password: "nouppercase1" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/uppercase/i);
  });

  it("rejects password with no digit", () => {
    const r = signUpSchema.safeParse({ ...valid, password: "NoDigitHere!" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/number/i);
  });

  it("strips extra unknown fields", () => {
    const r = signUpSchema.safeParse({ ...valid, extra: "field" });
    expect(r.success).toBe(true);
    expect(r.data).not.toHaveProperty("extra");
  });

  it("rejects missing name", () => {
    const { name, ...rest } = valid;
    expect(signUpSchema.safeParse(rest).success).toBe(false);
  });

  it("rejects missing email", () => {
    const { email, ...rest } = valid;
    expect(signUpSchema.safeParse(rest).success).toBe(false);
  });

  it("rejects missing password", () => {
    const { password, ...rest } = valid;
    expect(signUpSchema.safeParse(rest).success).toBe(false);
  });
});

describe("signInSchema", () => {
  const valid = { email: "alice@example.com", password: "anypassword" };

  it("accepts a valid payload", () => {
    expect(signInSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects invalid email", () => {
    expect(signInSchema.safeParse({ ...valid, email: "bad" }).success).toBe(false);
  });

  it("rejects empty password", () => {
    const r = signInSchema.safeParse({ ...valid, password: "" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/required/i);
  });

  it("rejects missing email", () => {
    const { email, ...rest } = valid;
    expect(signInSchema.safeParse(rest).success).toBe(false);
  });

  it("rejects missing password", () => {
    const { password, ...rest } = valid;
    expect(signInSchema.safeParse(rest).success).toBe(false);
  });
});
