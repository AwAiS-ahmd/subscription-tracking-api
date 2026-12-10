import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import { hashToken, issueRefreshToken } from "../../src/utils/issue-refreshToken.js";

vi.mock("../../src/lib/prisma.js", () => ({
  prisma: {
    refreshToken: {
      create: vi.fn(),
    },
  },
}));

const mockRefreshCreate = vi.mocked(prisma.refreshToken.create);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("hashToken", () => {
  it("returns a 64-character hex string (SHA-256)", () => {
    const result = hashToken("some-token");
    expect(result).toHaveLength(64);
    expect(result).toMatch(/^[a-f0-9]+$/);
  });

  it("is deterministic: same input gives same output", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
  });

  it("produces different hashes for different inputs", () => {
    expect(hashToken("token-a")).not.toBe(hashToken("token-b"));
  });

  it("handles empty string input", () => {
    const result = hashToken("");
    expect(result).toHaveLength(64);
  });

  it("handles unicode/special characters", () => {
    const result = hashToken("tökén-🔑");
    expect(result).toHaveLength(64);
    expect(result).toMatch(/^[a-f0-9]+$/);
  });

  it("produces different hash from input (not identity)", () => {
    const token = "my-refresh-token";
    expect(hashToken(token)).not.toBe(token);
  });
});

describe("issueRefreshToken", () => {
  it("generates a 96-char hex token and stores its SHA-256 hash", async () => {
    mockRefreshCreate.mockResolvedValue({} as never);
    const before = Date.now();

    const token = await issueRefreshToken("user-1", {
      userAgent: "vitest",
      ip: "127.0.0.1",
    });

    const after = Date.now();
    expect(token).toHaveLength(96);
    expect(token).toMatch(/^[a-f0-9]+$/);

    expect(mockRefreshCreate).toHaveBeenCalledOnce();
    const data = mockRefreshCreate.mock.calls[0]?.[0]?.data;
    expect(data?.userId).toBe("user-1");
    expect(data?.tokenHash).toBe(hashToken(token));
    expect(data?.userAgent).toBe("vitest");
    expect(data?.ip).toBe("127.0.0.1");

    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const expiresMs = (data?.expiresAt as Date).getTime();
    expect(expiresMs).toBeGreaterThanOrEqual(before + sevenDaysMs);
    expect(expiresMs).toBeLessThanOrEqual(after + sevenDaysMs);
  });

  it("generates unique tokens across consecutive calls", async () => {
    mockRefreshCreate.mockResolvedValue({} as never);

    const t1 = await issueRefreshToken("user-1", { userAgent: null, ip: null });
    const t2 = await issueRefreshToken("user-1", { userAgent: null, ip: null });

    expect(t1).not.toBe(t2);
  });
});
