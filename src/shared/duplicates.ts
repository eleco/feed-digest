import { canonical, type Post } from "./types";

// Posts about the same thing: they share an outgoing link, quote the same
// post, or say the same words. The first post of each group in list order
// stays as the card; the rest fold under it.

/** Tracking parameters that differ between shares of the same page. */
const TRACKING =
  /^(utm_\w+|ref|ref_src|ref_url|s|t|si|fbclid|gclid|igshid|mc_cid|mc_eid|cmpid|smid)$/i;
/** Text shorter than this ("GM", "This.") is too common to mean the same story. */
const MIN_TEXT = 40;

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** One key per page, so differently-tracked shares of an article match. */
export function linkKey(url: string): string | null {
  const post = canonical(url);
  if (post) return "post:" + post.id;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
  // Other X pages (profiles, search) are not a story.
  if (host === "x.com" || host === "twitter.com") return null;
  const path = parsed.pathname.replace(/\/+$/, "");
  const query = [...parsed.searchParams]
    .filter(([name]) => !TRACKING.test(name))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `${name}=${value}`)
    .join("&");
  // A bare home page (example.com) is shared for many different reasons.
  if (!path && !query) return null;
  return `link:${host}${path}${query ? "?" + query : ""}`;
}

export function duplicateKeys(post: Post): string[] {
  const keys = new Set<string>();
  for (const link of post.links ?? []) {
    const key = linkKey(link.url);
    if (key) keys.add(key);
  }
  const quoted = normalise(post.quotedText ?? "");
  if (quoted.length >= MIN_TEXT) keys.add("quote:" + quoted);
  const text = normalise(post.text);
  if (text.length >= MIN_TEXT) keys.add("text:" + text);
  return [...keys];
}

/**
 * Group items whose posts share a key, keeping list order. Groups are
 * transitive: A and B share a link, B and C quote the same post, so all three
 * are one group under A.
 */
export function groupDuplicates<T>(
  items: T[],
  postOf: (item: T) => Post | undefined,
): { items: T[]; others: Map<T, T[]> } {
  const owner = new Map<string, number>();
  const parent = items.map((_, index) => index);
  const root = (index: number): number => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  };
  items.forEach((item, index) => {
    const post = postOf(item);
    if (!post) return;
    for (const key of duplicateKeys(post)) {
      const first = owner.get(key);
      if (first === undefined) {
        owner.set(key, index);
        continue;
      }
      const a = root(first);
      const b = root(index);
      // The earlier item always leads, so the visible order is unchanged.
      if (a !== b) parent[Math.max(a, b)] = Math.min(a, b);
    }
  });
  const leaders: T[] = [];
  const others = new Map<T, T[]>();
  items.forEach((item, index) => {
    const top = root(index);
    if (top === index) leaders.push(item);
    else {
      const leader = items[top];
      others.set(leader, [...(others.get(leader) ?? []), item]);
    }
  });
  return { items: leaders, others };
}
