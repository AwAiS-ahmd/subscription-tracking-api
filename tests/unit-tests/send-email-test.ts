import { describe, it, expect, vi, beforeEach } from "vitest";
import { resend } from "../../src/lib/resend.js";
import { sendReminderEmail } from "../../src/utils/send-email.js";
import type { SendReminderEmailParams } from "../../src/types/email-reminder-type.js";

vi.mock("../../src/lib/resend.js", () => ({
  resend: {
    emails: {
      send: vi.fn(),
    },
  },
}));

const mockSend = vi.mocked(resend.emails.send);

const baseParams: SendReminderEmailParams = {
  to: "alice@example.com",
  type: "7 days before reminder",
  subscription: {
    userName: "Alice",
    subscriptionName: "Netflix",
    renewalDate: new Date("2026-06-15T00:00:00.000Z"),
    planName: "Entertainment",
    price: 15.99,
    currency: "USD",
    frequency: "MONTHLY",
    paymentMethod: "Card",
    accountSettingsLink: "https://example.com/settings",
    supportLink: "https://example.com/support",
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("sendReminderEmail", () => {
  it("sends email via Resend and returns response data", async () => {
    mockSend.mockResolvedValue({ data: { id: "email-1" }, error: null } as never);

    const result = await sendReminderEmail(baseParams);

    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "alice@example.com",
        subject: expect.stringContaining("Netflix"),
        html: expect.stringContaining("Alice"),
      }),
    );
    expect(result).toEqual({ id: "email-1" });
  });

  it("accepts ISO string renewalDate", async () => {
    mockSend.mockResolvedValue({ data: { id: "email-2" }, error: null } as never);

    await sendReminderEmail({
      ...baseParams,
      subscription: {
        ...baseParams.subscription,
        renewalDate: "2026-06-15T00:00:00.000Z",
      },
    });

    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining("June 15, 2026"),
      }),
    );
  });

  it("throws when 'to' is empty", async () => {
    await expect(sendReminderEmail({ ...baseParams, to: "" })).rejects.toThrow(
      "Missing required parameters",
    );
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("throws when 'type' is empty", async () => {
    await expect(
      sendReminderEmail({ ...baseParams, type: "" as never }),
    ).rejects.toThrow("Missing required parameters");
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("throws when email template type is invalid", async () => {
    await expect(
      sendReminderEmail({ ...baseParams, type: "unknown reminder" as never }),
    ).rejects.toThrow("Invalid email type");
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("throws when renewalDate is invalid", async () => {
    await expect(
      sendReminderEmail({
        ...baseParams,
        subscription: { ...baseParams.subscription, renewalDate: "invalid-date" },
      }),
    ).rejects.toThrow("Invalid renewal date");
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("throws when Resend returns an error", async () => {
    mockSend.mockResolvedValue({
      data: null,
      error: { message: "Rate limit exceeded" },
    } as never);

    await expect(sendReminderEmail(baseParams)).rejects.toThrow(
      "Failed to send reminder email: Rate limit exceeded",
    );
  });
});

