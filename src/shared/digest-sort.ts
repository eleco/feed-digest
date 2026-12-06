import type { Post, Ranked } from "./types";

export const digestSorts = {
  insight: "Most insightful (AI)",
  newest: "Newest posts first",
  oldest: "Oldest posts first",
  comments: "Most comments",
  commentRate: "Most comments per view",
  likes: "Most likes",
} as const;
export type DigestSort = keyof typeof digestSorts;
/** Below this, one reply swings the rate too much to rank a post by it. */
export const COMMENT_RATE_MIN_VIEWS = 100;
export function isDigestSort(value: unknown): value is DigestSort {
  return typeof value === "string" && Object.hasOwn(digestSorts, value);
}
export function sortDigest(
  items: Ranked[],
  posts: Post[],
  sort: DigestSort,
): Ranked[] {
  const byId = new Map(posts.map((post) => [post.id, post]));
  const metric = (item: Ranked): number | null | undefined => {
    const post = byId.get(item.id);
    switch (sort) {
      case "insight":
        return item.mode === "ai" ? item.score : null;
      case "newest":
      case "oldest":
        return post?.publishedAt;
      case "comments":
        return post?.comments;
      case "commentRate":
        // Replies per view: a small post that sparked a conversation beats a
        // widely seen one that did not. Posts with unknown or too few views
        // can't be rated fairly and go last.
        return post?.comments != null &&
          post.views != null &&
          post.views >= COMMENT_RATE_MIN_VIEWS
          ? post.comments / post.views
          : null;
      case "likes":
        return post?.likes;
      default:
        return item.score;
    }
  };
  return [...items].sort((a, b) => {
    const av = metric(a),
      bv = metric(b);
    // Unknown measurements always come last, including oldest-first sorting.
    const aMissing = av == null || !Number.isFinite(av);
    const bMissing = bv == null || !Number.isFinite(bv);
    if (aMissing || bMissing) return Number(aMissing) - Number(bMissing);
    return sort === "oldest" ? av! - bv! : bv! - av!;
  });
}
