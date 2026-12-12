import { expect, it } from "vitest";
import {
  defaultDigestFilters,
  filterDigest,
  isShortPost,
  readDigestFilters,
} from "../../src/shared/digest-filters";
import { post } from "../fixtures/data";
import type { Ranked } from "../../src/shared/types";
const posts = [
  post("1", { text: "Same text!", handle: "Example" }),
  post("2", { text: "same TEXT https://example.com", handle: "example" }),
  post("3", { text: "Different", handle: "example" }),
  post("4", { text: "", handle: "another" }),
  post("5", { text: "", handle: "another" }),
];
const items: Ranked[] = posts.map((p, i) => ({
  id: p.id,
  score: i === 0 || i === 3 ? 10 : 90,
  mode: i === 3 ? "basic" : "ai",
  takeaway: p.text,
  reason: "",
  flags: [],
}));
const feedback = [{ id: "2", handle: "example", value: "not-useful" as const }];
// These samples are short on purpose; the short-post filter is tested below.
const base = { ...defaultDigestFilters, hideShort: false };
const ids = (filters = base, order = items) =>
  filterDigest(order, posts, feedback, filters).map((p) => p.id);
it("defaults to all visible and ignores invalid stored values", () => {
  expect(ids()).toEqual(["1", "2", "3", "4", "5"]);
  expect(readDigestFilters({ lowScores: "true", repeatedText: true })).toEqual({
    ...defaultDigestFilters,
    repeatedText: true,
  });
});
it("applies each visibility switch independently without dropping unscored or empty-text posts", () => {
  expect(ids({ ...base, lowScores: true })).toEqual(["2", "3", "4", "5"]);
  expect(ids({ ...base, repeatedText: true })).toEqual(["1", "3", "4", "5"]);
  expect(ids({ ...base, repeatedAuthors: true })).toEqual(["1", "2", "4", "5"]);
  expect(ids({ ...base, notUseful: true })).toEqual(["1", "3", "4", "5"]);
});
it("combines filters after ordering without excluded posts consuming author or duplicate slots", () => {
  expect(
    ids({
      lowScores: true,
      repeatedText: true,
      repeatedAuthors: true,
      notUseful: true,
      hideReposts: true,
      groupSimilar: true,
      hideShort: false,
    }),
  ).toEqual(["3", "4", "5"]);
  expect(ids({ ...base, repeatedText: true }, [...items].reverse())).toEqual([
    "5",
    "4",
    "3",
    "2",
  ]);
  expect(items).toHaveLength(5);
});

it("hides literal blacklisted text case-insensitively in posts and quotes", () => {
  const sample = [
    post("1", { text: "A SPAM offer" }),
    post("2", { text: "Normal", quotedText: "spam inside a quote" }),
    post("3", { text: "A clean post" }),
  ];
  const ranked = sample.map((p) => ({ ...items[0], id: p.id }));
  expect(
    filterDigest(ranked, sample, [], base, [" Spam ", ""]).map((p) => p.id),
  ).toEqual(["3"]);
  expect(filterDigest(ranked, sample, [], base, [".*"])).toHaveLength(3);
  expect(filterDigest(ranked, sample, [], base, [])).toHaveLength(3);
});
it("hides reposts by default, keeps a saved choice to show them", () => {
  const withRepost = [...posts, post("6", { reposter: "Someone" })];
  const ranked = withRepost.map((p) => ({ ...items[0], id: p.id }));
  const shown = (filters = base) =>
    filterDigest(ranked, withRepost, [], filters).map((p) => p.id);
  expect(defaultDigestFilters.hideReposts).toBe(true);
  expect(shown()).not.toContain("6");
  expect(readDigestFilters(undefined).hideReposts).toBe(true);
  expect(readDigestFilters({ lowScores: true }).hideReposts).toBe(true);
  const saved = readDigestFilters({ hideReposts: false, hideShort: false });
  expect(saved.hideReposts).toBe(false);
  expect(shown(saved)).toContain("6");
});
it("hides posts under 30 characters or 3 words by default, not counting links", () => {
  expect(defaultDigestFilters.hideShort).toBe(true);
  expect(readDigestFilters(undefined).hideShort).toBe(true);
  const short = (text: string, quotedText: string | null = null) =>
    isShortPost({ text, quotedText });
  expect(short("")).toBe(true);
  expect(short("lol")).toBe(true);
  expect(short("This is huge news today")).toBe(true); // 23 characters
  expect(short("Supercalifragilisticexpialidocious!!")).toBe(true); // 1 word
  expect(short("Read this https://example.com/a-very-long-article-path")).toBe(
    true,
  );
  expect(short("A full sentence that says something useful.")).toBe(false);
  expect(
    short("Wow.", "A long quoted post that explains the whole thing."),
  ).toBe(false);
  const sample = [
    post("1", { text: "ok" }),
    post("2", { text: "A full sentence that says something useful." }),
  ];
  const ranked = sample.map((p) => ({ ...items[0], id: p.id }));
  expect(
    filterDigest(ranked, sample, [], defaultDigestFilters).map((p) => p.id),
  ).toEqual(["2"]);
  expect(filterDigest(ranked, sample, [], base).map((p) => p.id)).toEqual([
    "1",
    "2",
  ]);
});
