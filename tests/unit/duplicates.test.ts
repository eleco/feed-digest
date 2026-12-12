import { expect, it } from "vitest";
import {
  duplicateKeys,
  groupDuplicates,
  linkKey,
} from "../../src/shared/duplicates";
import type { Post } from "../../src/shared/types";

const post = (id: string, extra: Partial<Post> = {}): Post => ({
  id,
  url: `https://x.com/a${id}/status/${id}`,
  handle: "a" + id,
  author: "A " + id,
  text: "Something entirely different number " + id,
  publishedAt: 1,
  collectedAt: 1,
  observations: [],
  quotedText: null,
  reposter: null,
  reply: false,
  promoted: false,
  truncated: false,
  mediaOnly: false,
  likes: null,
  pinned: false,
  ...extra,
});
const link = (url: string) => [{ url, source: "post" as const }];

it("matches shares of the same page despite tracking and www", () => {
  expect(linkKey("https://www.example.com/story/?utm_source=x&id=4")).toBe(
    "link:example.com/story?id=4",
  );
  expect(linkKey("https://example.com/story?id=4&s=20")).toBe(
    "link:example.com/story?id=4",
  );
  expect(linkKey("https://x.com/bob/status/77")).toBe("post:77");
  // Home pages and other X pages are not a story.
  expect(linkKey("https://example.com/")).toBeNull();
  expect(linkKey("https://x.com/bob")).toBeNull();
});
it("ignores short text and quotes", () => {
  expect(duplicateKeys(post("1", { text: "GM", quotedText: "Wow" }))).toEqual(
    [],
  );
});
it("folds later posts on the same story under the first, keeping order", () => {
  const posts = [
    post("1", { links: link("https://example.com/story?utm_medium=a") }),
    post("2"),
    post("3", { links: link("https://www.example.com/story") }),
    // Shares a quoted post with 5, which shares a link with 1: one group.
    post("4", {
      quotedText: "The quoted post everyone is talking about today",
    }),
    post("5", {
      quotedText: "The quoted post everyone is talking about today!",
      links: link("https://example.com/story"),
    }),
    post("6", {
      text: "Breaking: the same exact words posted by two accounts",
    }),
    post("7", {
      text: "BREAKING — the same exact words posted by two accounts",
    }),
  ];
  const byId = new Map(posts.map((p) => [p.id, p]));
  const grouped = groupDuplicates(
    posts.map((p) => p.id),
    (id) => byId.get(id),
  );
  expect(grouped.items).toEqual(["1", "2", "6"]);
  expect(grouped.others.get("1")).toEqual(["3", "4", "5"]);
  expect(grouped.others.get("6")).toEqual(["7"]);
  expect(grouped.others.has("2")).toBe(false);
});
