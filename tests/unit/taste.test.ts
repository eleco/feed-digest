import { expect, it } from "vitest";
import {
  addOpen,
  describeTaste,
  learnTaste,
  readOpens,
  tasteBoost,
} from "../../src/shared/taste";
import { readSeen, seenRecord } from "../../src/shared/seen";
import { post } from "../fixtures/data";
import type { Sector } from "../../src/shared/categories";

const day = 86400000;
const now = 100 * day;
const sectors: Record<string, Sector[]> = {
  "1": ["technology"],
  "2": ["politics"],
  "3": ["technology", "science"],
};
const sectorsOf = (id: string) => sectors[id];

it("learns authors and topics from marks, favourites, pins and opens", () => {
  const taste = learnTaste(
    {
      feedback: [
        { id: "1", value: "useful", handle: "Alice" },
        { id: "2", value: "not-useful", handle: "bob" },
      ],
      favorites: ["carol"],
      pinned: [post("3", { handle: "alice", pinned: true })],
      opens: [{ postId: "9", handle: "dan", sectors: ["science"], at: now }],
      sectorsOf,
    },
    now,
  );
  expect(taste.authors).toEqual({ alice: 5, bob: -3, carol: 3, dan: 1 });
  expect(taste.sectors).toEqual({ technology: 5, politics: -3, science: 3 });
  expect(taste.signals).toBe(5);
  expect(describeTaste(taste)).toEqual({
    likedAuthors: ["@alice", "@carol", "@dan"],
    avoidedAuthors: ["@bob"],
    likedTopics: ["Technology", "Science"],
    avoidedTopics: ["Politics"],
  });
});

it("fades opened links over two weeks and forgets them after thirty days", () => {
  const open = (age: number) =>
    learnTaste(
      { opens: [{ postId: "1", handle: "a", at: now - age * day }] },
      now,
    ).authors.a;
  expect(open(0)).toBe(1);
  expect(open(14)).toBeCloseTo(0.5);
  expect(open(31)).toBeUndefined();
});

it("keeps a single mark worth what it was before learning, with caps", () => {
  const one = (value: "useful" | "not-useful") =>
    learnTaste({ feedback: [{ id: "x", value, handle: "a" }] });
  expect(tasteBoost("A", undefined, one("useful"))).toBe(8);
  expect(tasteBoost("a", undefined, one("not-useful"))).toBe(-15);
  const many = learnTaste({ favorites: ["a"], opens: [] });
  many.authors.a = 100;
  expect(tasteBoost("a", undefined, many)).toBe(16);
  many.sectors.technology = 1000;
  expect(tasteBoost("z", ["technology"], many)).toBeCloseTo(6);
  expect(tasteBoost("z", ["sports"], many)).toBe(0);
});

it("keeps one open per post, drops stale or invalid ones, and caps the log", () => {
  let events = readOpens({ events: [{ postId: "1" }, null] }, now);
  expect(events).toEqual([]);
  events = addOpen(
    events,
    { postId: "1", handle: "a", at: now - 40 * day },
    now,
  );
  expect(events).toEqual([]);
  events = addOpen(events, { postId: "1", handle: "a", at: now - day }, now);
  events = addOpen(events, { postId: "1", handle: "a", at: now }, now);
  expect(events).toEqual([{ postId: "1", handle: "a", at: now }]);
  for (let i = 0; i < 1100; i++)
    events = addOpen(events, { postId: "p" + i, handle: "a", at: now }, now);
  expect(events).toHaveLength(1000);
  expect(events.at(-1)!.postId).toBe("p1099");
});

it("reads seen posts and keeps only posts still saved", () => {
  expect(readSeen(undefined).size).toBe(0);
  const seen = readSeen({
    id: "seen",
    at: { "1": 5, "2": 6, bad: 1, "3": "x" },
  });
  expect([...seen]).toEqual([
    ["1", 5],
    ["2", 6],
  ]);
  expect(seenRecord(seen, new Set(["2"]))).toEqual({
    id: "seen",
    at: { "2": 6 },
  });
});
