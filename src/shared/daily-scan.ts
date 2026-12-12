// A scan started by Chrome once a day, followed by a notification.
export interface DailyScan {
  enabled: boolean;
  /** Local time of day, "HH:MM". */
  time: string;
}
export const DAILY_SCAN_KEY = "dailyScan";
export const DAILY_SCAN_ALARM = "dailyScan";
export const defaultDailyScan: DailyScan = { enabled: false, time: "08:00" };
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
export function readDailyScan(raw: unknown): DailyScan {
  const value =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    enabled: value.enabled === true,
    time:
      typeof value.time === "string" && TIME.test(value.time)
        ? value.time
        : defaultDailyScan.time,
  };
}
/** The next moment after `now` at this local time of day. */
export function nextDailyScan(time: string, now = Date.now()) {
  const [, hours, minutes] =
    TIME.exec(time) ?? TIME.exec(defaultDailyScan.time)!;
  const next = new Date(now);
  next.setHours(Number(hours), Number(minutes), 0, 0);
  // Set the date rather than adding 24 hours, so daylight saving keeps the time.
  if (next.getTime() <= now) next.setDate(next.getDate() + 1);
  return next.getTime();
}
/** Notification text for a finished scheduled scan. */
export function dailyScanMessage(
  state: string,
  fresh: number,
  reason: string,
): { title: string; message: string } {
  if (state === "completed" || (state === "partial" && fresh > 0))
    return {
      title: fresh
        ? `${fresh} new post${fresh === 1 ? "" : "s"} to read`
        : "Nothing new since your last visit",
      message:
        state === "partial"
          ? `Your daily scan stopped early: ${reason}`
          : "Your daily scan has finished. Click to open your digest.",
    };
  return {
    title: "Your daily scan could not finish",
    message:
      (reason || "The scan stopped.") +
      " Open X to check you are signed in, then scan from the digest.",
  };
}
