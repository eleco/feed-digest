/** Favourite authors: lower-case X handles, stored in chrome.storage.local. */
export const FAVORITES_MAX = 500;
export function readFavorites(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const handles = raw
    .filter(
      (value): value is string =>
        typeof value === "string" && /^[a-zA-Z0-9_]{1,15}$/.test(value),
    )
    .map((value) => value.toLowerCase());
  return [...new Set(handles)].slice(0, FAVORITES_MAX);
}
export function toggleFavorite(favorites: string[], handle: string): string[] {
  const id = handle.toLowerCase();
  return favorites.includes(id)
    ? favorites.filter((value) => value !== id)
    : [...favorites, id].slice(-FAVORITES_MAX);
}
/** Moves posts by favourite authors to the front, keeping each group's order. */
export function favoritesFirst<T>(
  items: T[],
  handleOf: (item: T) => string | undefined,
  favorites: Iterable<string>,
): T[] {
  const set = new Set([...favorites].map((value) => value.toLowerCase()));
  if (!set.size) return items;
  const isFavorite = (item: T) => set.has(handleOf(item)?.toLowerCase() ?? "");
  return [
    ...items.filter(isFavorite),
    ...items.filter((item) => !isFavorite(item)),
  ];
}
