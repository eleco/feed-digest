import { expect, it } from "vitest";
import {
  dailyScanMessage,
  nextDailyScan,
  readDailyScan,
} from "../../src/shared/daily-scan";

it("reads the daily scan setting, off by default", () => {
  expect(readDailyScan(undefined)).toEqual({ enabled: false, time: "08:00" });
  expect(readDailyScan({ enabled: true, time: "07:05" })).toEqual({
    enabled: true,
    time: "07:05",
  });
  expect(readDailyScan({ enabled: "yes", time: "25:00" })).toEqual({
    enabled: false,
    time: "08:00",
  });
});
it("schedules the next local time of day, today or tomorrow", () => {
  const morning = new Date(2026, 11, 12, 6, 0).getTime();
  expect(nextDailyScan("07:30", morning)).toBe(
    new Date(2026, 11, 12, 7, 30).getTime(),
  );
  const evening = new Date(2026, 11, 12, 20, 0).getTime();
  expect(nextDailyScan("07:30", evening)).toBe(
    new Date(2026, 11, 13, 7, 30).getTime(),
  );
  // Exactly at the time, the next scan is tomorrow.
  const now = new Date(2026, 11, 12, 7, 30).getTime();
  expect(nextDailyScan("07:30", now)).toBe(
    new Date(2026, 11, 13, 7, 30).getTime(),
  );
});
it("words the notification by outcome", () => {
  expect(dailyScanMessage("completed", 12, "").title).toBe(
    "12 new posts to read",
  );
  expect(dailyScanMessage("completed", 1, "").title).toBe("1 new post to read");
  expect(dailyScanMessage("completed", 0, "").title).toBe(
    "Nothing new since your last visit",
  );
  expect(dailyScanMessage("partial", 3, "For You: no posts").message).toContain(
    "stopped early: For You: no posts",
  );
  const failed = dailyScanMessage("blocked", 0, "Sign in to X.");
  expect(failed.title).toBe("Your daily scan could not finish");
  expect(failed.message).toContain("Sign in to X.");
});
