import type { Feedback, Post, Ranked } from "./types";
export const defaultDigestFilters = {
  lowScores: false,
  repeatedText: false,
  repeatedAuthors: false,
  notUseful: false,
  /** Reposts are someone else's post passed on; most readers skip them. */
  hideReposts: true,
  /** Posts too short to say much; see isShortPost. */
  hideShort: true,
  /** Fold posts sharing a link, a quoted post or the same text into one card. */
  groupSimilar: true,
};
export const SHORT_POST_CHARS = 30;
export const SHORT_POST_WORDS = 3;
/**
 * Fewer than 30 characters or 3 words, not counting links. Quoted text
 * counts, so a brief comment on a substantial quoted post is kept.
 */
export function isShortPost(post: Pick<Post, "text" | "quotedText">) {
  const text = `${post.text}\n${post.quotedText ?? ""}`
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = text.split(" ").filter((word) => /[\p{L}\p{N}]/u.test(word));
  return text.length < SHORT_POST_CHARS || words.length < SHORT_POST_WORDS;
}
export type DigestFilters = typeof defaultDigestFilters;
export function readDigestFilters(raw: unknown): DigestFilters {
  const value =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(
    Object.entries(defaultDigestFilters).map(([key, fallback]) => [
      key,
      typeof value[key] === "boolean" ? value[key] : fallback,
    ]),
  ) as DigestFilters;
}
const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
// Apply to the current sorted view so the first visible matching post is retained.
export function filterDigest(
  items: Ranked[],
  posts: Post[],
  feedback: Feedback[],
  filters: DigestFilters,
  blacklist: string[] = [],
): Ranked[] {
  const blocked = blacklist
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);
  const byId = new Map(posts.map((p) => [p.id, p]));
  const rejected = new Set(
    feedback.filter((f) => f.value === "not-useful").map((f) => f.id),
  );
  const texts = new Set<string>();
  const authors = new Map<string, number>();
  return items.filter((item) => {
    const post = byId.get(item.id);
    if (
      !post ||
      blocked.some((word) =>
        `${post.text}\n${post.quotedText ?? ""}`.toLowerCase().includes(word),
      ) ||
      (filters.lowScores && item.mode === "ai" && item.score < 30) ||
      (filters.notUseful && rejected.has(item.id)) ||
      (filters.hideReposts && !!post.reposter) ||
      (filters.hideShort && isShortPost(post))
    )
      return false;
    const text = normalise(post.text);
    const author = post.handle.toLowerCase().replace(/^@/, "");
    if (filters.repeatedText && text && texts.has(text)) return false;
    if (filters.repeatedAuthors && (authors.get(author) ?? 0) >= 2)
      return false;
    if (text) texts.add(text);
    authors.set(author, (authors.get(author) ?? 0) + 1);
    return true;
  });
}
