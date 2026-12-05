import { expect, it } from "vitest";
import {
  favoritesFirst,
  readFavorites,
  toggleFavorite,
} from "../../src/shared/favorites";
it("reads only valid handles, lower-cased and deduplicated", () => {
  expect(readFavorites(undefined)).toEqual([]);
  expect(readFavorites("alice")).toEqual([]);
  expect(readFavorites(["Alice", "alice", "bad handle", 3, "bob_1"])).toEqual([
    "alice",
    "bob_1",
  ]);
});
it("toggles a handle ignoring case", () => {
  expect(toggleFavorite([], "Alice")).toEqual(["alice"]);
  expect(toggleFavorite(["alice", "bob"], "ALICE")).toEqual(["bob"]);
});
it("puts favourite authors first and keeps the sort within each group", () => {
  const items = [
    { id: 1, handle: "a" },
    { id: 2, handle: "Fav" },
    { id: 3, handle: "b" },
    { id: 4, handle: "other" },
    { id: 5, handle: "fav" },
  ];
  const ids = (favorites: string[]) =>
    favoritesFirst(items, (item) => item.handle, favorites).map((i) => i.id);
  expect(ids([])).toEqual([1, 2, 3, 4, 5]);
  expect(ids(["fav"])).toEqual([2, 5, 1, 3, 4]);
  expect(ids(["fav", "b"])).toEqual([2, 3, 5, 1, 4]);
});
