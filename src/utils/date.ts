import {
  addDays,
  addMonths,
  addYears,
  differenceInCalendarMonths,
  differenceInCalendarYears,
  differenceInDays,
  isAfter,
  isBefore,
  isValid,
} from "date-fns";
import type { Frequency } from "../generated/prisma/client.js";

export const addPeriods = (start: Date, frequency: Frequency, count: number): Date => {
  switch (frequency) {
    case "WEEKLY":
      return addDays(start, 7 * count);
    case "MONTHLY":
      return addMonths(start, count);
    case "YEARLY":
      return addYears(start, count);
    default: {
      const _exhaustive: never = frequency;
      throw new Error(`Unsupported frequency: ${_exhaustive}`);
    }
  }
};

 export const estimatePeriods = (
  start: Date,
  frequency: Frequency,
  from: Date,
): number => {
  switch (frequency) {
    case "WEEKLY":
      return Math.floor(differenceInDays(from, start) / 7);
    case "MONTHLY":
      return differenceInCalendarMonths(from, start);
    case "YEARLY":
      return differenceInCalendarYears(from, start);
    default: {
      const _exhaustive: never = frequency;
      throw new Error(`Unsupported frequency: ${_exhaustive}`);
    }
  }
};

/**
 * Returns the first renewal date strictly after `from`.
 * If startDate has not happened yet (or is exactly `from`), startDate itself
 * is the first renewal.
 */
export const calculateNextRenewalDate = (
  startDate: Date,
  frequency: Frequency,
  from: Date = new Date(),
): Date => {
  if (!isValid(startDate) || !isValid(from)) {
    throw new Error("Invalid date passed to calculateNextRenewalDate");
  }

  if (!isBefore(startDate, from)) return startDate;

  let count = Math.max(1, estimatePeriods(startDate, frequency, from) - 1);
  let next = addPeriods(startDate, frequency, count);

  while (!isAfter(next, from)) {
    count++;
    next = addPeriods(startDate, frequency, count);
  }

  return next;
};
