import { describe, it, expect, beforeAll } from "vitest";
import {
  generateEmailTemplate,
  emailTemplates,
} from "../../src/utils/email-template.js";
import type { RenewalEmailParams } from "../../src/types/email-reminder-type.js";

const base: RenewalEmailParams = {
  userName: "Alice",
  subscriptionName: "Netflix",
  renewalDate: new Date("2025-06-15T00:00:00Z"),
  planName: "Tech",
  price: 9.99,
  currency: "USD",
  frequency: "MONTHLY",
  paymentMethod: "Credit Card",
  accountSettingsLink: "https://example.com/settings",
  supportLink: "https://example.com/support",
  daysLeft: 7,
};

describe("generateEmailTemplate", () => {
  beforeAll(() => {
    generateEmailTemplate(base);
  }, 30_000);

  it("renders the user name", () => {
    expect(generateEmailTemplate(base)).toContain("Alice");
  });

  it("renders the subscription name", () => {
    expect(generateEmailTemplate(base)).toContain("Netflix");
  });

  it("renders daysLeft", () => {
    const html = generateEmailTemplate({ ...base, daysLeft: 3 });
    expect(html).toContain("3 days from today");
  });

  it("renders formatted date (UTC)", () => {
    const html = generateEmailTemplate(base);
    expect(html).toContain("June 15, 2025");
  });

  it("renders formatted price", () => {
    const html = generateEmailTemplate({ ...base, price: 9.99, currency: "USD" });
    expect(html).toContain("$9.99");
  });

  it("escapes HTML in userName", () => {
    const html = generateEmailTemplate({ ...base, userName: '<script>alert("xss")</script>' });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("escapes HTML in subscriptionName", () => {
    const html = generateEmailTemplate({ ...base, subscriptionName: "A&B <Plan>" });
    expect(html).toContain("A&amp;B");
    expect(html).toContain("&lt;Plan&gt;");
    expect(html).not.toContain("<Plan>");
  });

  it("escapes HTML in planName", () => {
    const html = generateEmailTemplate({ ...base, planName: 'He said "hi"' });
    expect(html).toContain("&quot;hi&quot;");
  });

  it("escapes HTML in paymentMethod including single quotes", () => {
    const html = generateEmailTemplate({ ...base, paymentMethod: "Alice's Card & Wire" });
    expect(html).toContain("Alice&#39;s Card &amp; Wire");
  });

  it("formats zero price cleanly", () => {
    const html = generateEmailTemplate({ ...base, price: 0 });
    expect(html).toContain("$0.00");
  });

  it("throws on negative price", () => {
    expect(() => generateEmailTemplate({ ...base, price: -1 })).toThrow(
      "Invalid subscription price",
    );
  });

  it("throws on NaN or Infinity price", () => {
    expect(() => generateEmailTemplate({ ...base, price: Number.NaN })).toThrow(
      "Invalid subscription price",
    );
    expect(() => generateEmailTemplate({ ...base, price: Number.POSITIVE_INFINITY })).toThrow(
      "Invalid subscription price",
    );
  });

  it("throws on an invalid renewal date", () => {
    expect(() =>
      generateEmailTemplate({ ...base, renewalDate: new Date("not-a-date") }),
    ).toThrow("Invalid renewal date");
  });

  it("includes account settings and support links", () => {
    const html = generateEmailTemplate(base);
    expect(html).toContain("https://example.com/settings");
    expect(html).toContain("https://example.com/support");
  });
});

describe("emailTemplates array", () => {
  it("has exactly 3 entries", () => {
    expect(emailTemplates).toHaveLength(3);
  });

  it("covers 7-day, 5-day and 1-day labels", () => {
    const labels = emailTemplates.map((t) => t.label);
    expect(labels).toContain("7 days before reminder");
    expect(labels).toContain("5 days before reminder");
    expect(labels).toContain("1 days before reminder");
  });

  it("7-day template subject mentions 7", () => {
    const t = emailTemplates.find((t) => t.label === "7 days before reminder")!;
    expect(t.generateSubject("Netflix")).toContain("7");
  });

  it("5-day template subject mentions 5", () => {
    const t = emailTemplates.find((t) => t.label === "5 days before reminder")!;
    expect(t.generateSubject("Netflix")).toContain("5");
  });

  it("1-day template subject mentions Tomorrow", () => {
    const t = emailTemplates.find((t) => t.label === "1 days before reminder")!;
    expect(t.generateSubject("Netflix")).toContain("Tomorrow");
  });

  it("7-day template body passes daysLeft=5 to generator", () => {
    const t = emailTemplates.find((t) => t.label === "7 days before reminder")!;
    const html = t.generateBody({ ...base });
    expect(html).toContain("5 days from today");
  });

  it("5-day template body passes daysLeft=2 to generator", () => {
    const t = emailTemplates.find((t) => t.label === "5 days before reminder")!;
    const html = t.generateBody({ ...base });
    expect(html).toContain("2 days from today");
  });

  it("1-day template body passes daysLeft=1 to generator", () => {
    const t = emailTemplates.find((t) => t.label === "1 days before reminder")!;
    const html = t.generateBody({ ...base });
    expect(html).toContain("1 days from today");
  });
});

