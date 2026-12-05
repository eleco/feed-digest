import { categoryLabel, type Sector } from "./categories";
import type { Feedback, Post } from "./types";

/** A link the reader opened from the digest: a mild sign of interest. */
export interface OpenEvent {
  postId: string;
  handle: string;
  sectors?: Sector[];
  at: number;
}
export interface OpensRecord {
  id: "opens";
  events: OpenEvent[];
}
export const OPENS_ID = "opens";
export const OPENS_MAX = 1000;
export const OPENS_MAX_AGE = 30 * 86400000;
const OPEN_HALF_LIFE = 14 * 86400000;
/** Signal strength for each thing the reader does. */
export const TASTE_WEIGHTS = {
  useful: 3,
  notUseful: -3,
  favorite: 3,
  pinned: 2,
  opened: 1,
} as const;

/** Learned affinity: positive likes, negative dislikes. Keys lower case. */
export interface Taste {
  authors: Record<string, number>;
  sectors: Partial<Record<Sector, number>>;
  /** How many distinct signals the taste was learned from. */
  signals: number;
}
export const emptyTaste = (): Taste => ({
  authors: {},
  sectors: {},
  signals: 0,
});

export function readOpens(raw: unknown, now = Date.now()): OpenEvent[] {
  const events = (raw as Partial<OpensRecord> | undefined)?.events;
  if (!Array.isArray(events)) return [];
  return events
    .filter(
      (e): e is OpenEvent =>
        !!e &&
        typeof e.postId === "string" &&
        typeof e.handle === "string" &&
        Number.isFinite(e.at) &&
        now - e.at <= OPENS_MAX_AGE &&
        (e.sectors === undefined || Array.isArray(e.sectors)),
    )
    .slice(-OPENS_MAX);
}
export function addOpen(
  events: OpenEvent[],
  event: OpenEvent,
  now = Date.now(),
): OpenEvent[] {
  return readOpens(
    { events: [...events.filter((e) => e.postId !== event.postId), event] },
    now,
  );
}

/**
 * What the reader likes, learned from what they did: Useful and Not useful
 * marks, favourite authors, pinned posts and opened links. Explicit marks are
 * reversible and count fully; opened links fade with a two-week half-life.
 */
export function learnTaste(
  input: {
    feedback?: Feedback[];
    favorites?: string[];
    pinned?: Post[];
    opens?: OpenEvent[];
    sectorsOf?: (postId: string) => Sector[] | undefined;
  },
  now = Date.now(),
): Taste {
  const taste = emptyTaste();
  const add = (
    handle: string | undefined,
    sectors: readonly Sector[] | undefined,
    weight: number,
  ) => {
    taste.signals++;
    if (handle) {
      const id = handle.toLowerCase();
      taste.authors[id] = (taste.authors[id] ?? 0) + weight;
    }
    for (const sector of new Set(sectors ?? []))
      taste.sectors[sector] = (taste.sectors[sector] ?? 0) + weight;
  };
  const sectorsOf = input.sectorsOf ?? (() => undefined);
  for (const f of input.feedback ?? [])
    add(
      f.handle,
      sectorsOf(f.id),
      f.value === "useful" ? TASTE_WEIGHTS.useful : TASTE_WEIGHTS.notUseful,
    );
  for (const handle of input.favorites ?? [])
    add(handle, undefined, TASTE_WEIGHTS.favorite);
  for (const post of input.pinned ?? [])
    add(post.handle, sectorsOf(post.id), TASTE_WEIGHTS.pinned);
  for (const open of input.opens ?? []) {
    const age = Math.max(0, now - open.at);
    if (age > OPENS_MAX_AGE) continue;
    add(
      open.handle,
      open.sectors ?? sectorsOf(open.postId),
      TASTE_WEIGHTS.opened * 0.5 ** (age / OPEN_HALF_LIFE),
    );
  }
  return taste;
}

/**
 * Shortlist points from learned taste. A single Useful mark on an author is
 * worth +8 and a single Not useful −15, as before learning existed; more
 * signals add up to a cap. Topics add up to ±6 and saturate gently.
 */
export function tasteBoost(
  handle: string,
  sectors: readonly Sector[] | undefined,
  taste: Taste,
) {
  const author = taste.authors[handle.toLowerCase()] ?? 0;
  const authorPoints =
    author > 0 ? Math.min(16, (author * 8) / 3) : Math.max(-25, author * 5);
  const topic = [...new Set(sectors ?? [])].reduce(
    (sum, sector) => sum + (taste.sectors[sector] ?? 0),
    0,
  );
  return authorPoints + 6 * Math.tanh(topic / 9);
}

/** The strongest learned likes and dislikes, for the editor and settings. */
export function describeTaste(taste: Taste, limit = 8) {
  const ranked = (record: Record<string, number>) =>
    Object.entries(record).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    );
  const authors = ranked(taste.authors);
  const sectors = ranked(taste.sectors as Record<string, number>).filter(
    ([sector]) => sector !== "other",
  );
  const top = (rows: [string, number][], sign: 1 | -1) =>
    (sign > 0 ? rows : [...rows].reverse())
      .filter(([, value]) => sign * value >= 0.5)
      .slice(0, limit)
      .map(([key]) => key);
  return {
    likedAuthors: top(authors, 1).map((h) => "@" + h),
    avoidedAuthors: top(authors, -1).map((h) => "@" + h),
    likedTopics: top(sectors, 1).map(categoryLabel),
    avoidedTopics: top(sectors, -1).map(categoryLabel),
  };
}
