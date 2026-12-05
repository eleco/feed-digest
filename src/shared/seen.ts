/**
 * Posts the reader has already seen in the digest, by post ID, with the time
 * they were seen. Stored in the "meta" store so it is pruned with the posts.
 */
export interface SeenRecord {
  id: "seen";
  at: Record<string, number>;
}
export const SEEN_ID = "seen";
/** A card counts as seen after this long mostly on screen. */
export const SEEN_DWELL_MS = 1000;
export function readSeen(raw: unknown): Map<string, number> {
  const at = (raw as Partial<SeenRecord> | undefined)?.at;
  if (!at || typeof at !== "object") return new Map();
  return new Map(
    Object.entries(at).filter(
      ([id, time]) => /^\d{1,25}$/.test(id) && Number.isFinite(time),
    ),
  );
}
export function seenRecord(
  seen: Map<string, number>,
  keep?: Set<string>,
): SeenRecord {
  return {
    id: "seen",
    at: Object.fromEntries([...seen].filter(([id]) => !keep || keep.has(id))),
  };
}
