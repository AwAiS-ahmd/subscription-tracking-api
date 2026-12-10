import { describe, it, expect } from "vitest";
import {
  addPeriods,
  estimatePeriods,
  calculateNextRenewalDate,
} from "../../src/utils/date.js";

describe("addPeriods", () => {
  it("adds 7*count days for WEEKLY frequency", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    expect(addPeriods(start, "WEEKLY", 2)).toEqual(new Date("2026-01-15T00:00:00.000Z"));
  });

  it("adds months for MONTHLY frequency", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    expect(addPeriods(start, "MONTHLY", 2)).toEqual(new Date("2026-03-01T00:00:00.000Z"));
  });

  it("clamps end-of-month dates when adding months", () => {
    const start = new Date("2026-01-31T00:00:00.000Z");
    const result = addPeriods(start, "MONTHLY", 1);
    expect(result.getUTCMonth()).toBe(1);
    expect(result.getUTCDate()).toBe(28);
  });

  it("adds years for YEARLY frequency", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    expect(addPeriods(start, "YEARLY", 2)).toEqual(new Date("2028-01-01T00:00:00.000Z"));
  });

  it("handles count of 0 by returning equivalent date", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    expect(addPeriods(start, "MONTHLY", 0)).toEqual(start);
  });

  it("throws on unsupported frequency", () => {
    expect(() => addPeriods(new Date(), "DAILY" as never, 1)).toThrow(/Unsupported frequency/);
  });
});

describe("estimatePeriods", () => {
  const start = new Date("2026-01-01T00:00:00.000Z");

  it("returns difference of weeks for WEEKLY", () => {
    expect(estimatePeriods(start, "WEEKLY", new Date("2026-01-15T00:00:00.000Z"))).toBe(2);
  });

  it("floors partial weeks for WEEKLY", () => {
    expect(estimatePeriods(start, "WEEKLY", new Date("2026-01-13T00:00:00.000Z"))).toBe(1);
  });

  it("returns difference of calendar months for MONTHLY", () => {
    expect(estimatePeriods(start, "MONTHLY", new Date("2026-03-01T00:00:00.000Z"))).toBe(2);
  });

  it("returns difference of calendar years for YEARLY", () => {
    expect(estimatePeriods(start, "YEARLY", new Date("2027-01-01T00:00:00.000Z"))).toBe(1);
  });

  it("throws on unsupported frequency", () => {
    expect(() => estimatePeriods(start, "DAILY" as never, new Date())).toThrow(/Unsupported frequency/);
  });
});

describe("calculateNextRenewalDate", () => {
  it("returns startDate when startDate is in the future relative to from", () => {
    const start = new Date("2026-06-01T00:00:00.000Z");
    const from = new Date("2026-05-01T00:00:00.000Z");

    expect(calculateNextRenewalDate(start, "MONTHLY", from)).toEqual(start);
  });

  it("returns startDate when startDate equals from", () => {
    const date = new Date("2026-05-01T00:00:00.000Z");

    expect(calculateNextRenewalDate(date, "MONTHLY", date)).toEqual(date);
  });

  it("advances past from for WEEKLY subscriptions", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    const from = new Date("2026-01-16T00:00:00.000Z");

    expect(calculateNextRenewalDate(start, "WEEKLY", from)).toEqual(
      new Date("2026-01-22T00:00:00.000Z"),
    );
  });

  it("advances strictly after from when from lands exactly on a renewal boundary", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    const from = new Date("2026-01-15T00:00:00.000Z");

    expect(calculateNextRenewalDate(start, "WEEKLY", from)).toEqual(
      new Date("2026-01-22T00:00:00.000Z"),
    );
  });

  it("advances past from for MONTHLY subscriptions", () => {
    const start = new Date("2025-01-15T00:00:00.000Z");
    const from = new Date("2025-04-20T00:00:00.000Z");

    expect(calculateNextRenewalDate(start, "MONTHLY", from)).toEqual(
      new Date("2025-05-15T00:00:00.000Z"),
    );
  });

  it("advances past from for YEARLY subscriptions including leap-year start", () => {
    const start = new Date("2024-02-29T00:00:00.000Z");
    const from = new Date("2025-03-01T00:00:00.000Z");

    expect(calculateNextRenewalDate(start, "YEARLY", from)).toEqual(
      new Date("2026-02-28T00:00:00.000Z"),
    );
  });

  it("throws on invalid startDate", () => {
    expect(() =>
      calculateNextRenewalDate(new Date("invalid"), "MONTHLY", new Date()),
    ).toThrow("Invalid date passed to calculateNextRenewalDate");
  });

  it("throws on invalid from date", () => {
    expect(() =>
      calculateNextRenewalDate(new Date("2026-01-01T00:00:00.000Z"), "MONTHLY", new Date("invalid")),
    ).toThrow("Invalid date passed to calculateNextRenewalDate");
  });
});
