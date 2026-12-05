import type { Sector } from "../shared/categories";
import { readFavorites } from "../shared/favorites";
import { learnTaste } from "../shared/taste";
import { openedLinks, savedCollection } from "./db";

/** The reader's taste, learned from everything saved on this device. */
export async function loadTaste(now = Date.now()) {
  const [archive, opens, stored] = await Promise.all([
    savedCollection(),
    openedLinks(now),
    chrome.storage.local.get("digestFavorites"),
  ]);
  // Topic labels come from AI analysis; later results replace earlier ones.
  const sectors = new Map<string, Sector[]>();
  for (const digest of [...archive.digests].sort(
    (a, b) => a.createdAt - b.createdAt,
  ))
    for (const item of digest.items)
      if (item.mode === "ai" && item.sectors)
        sectors.set(item.id, item.sectors);
  for (const run of [...archive.runs].sort((a, b) => a.startedAt - b.startedAt))
    for (const entry of run.aiAudit?.posts ?? [])
      if (entry.result?.sectors)
        sectors.set(entry.result.id, entry.result.sectors);
  return learnTaste(
    {
      feedback: archive.feedback,
      favorites: readFavorites(stored.digestFavorites),
      pinned: archive.posts.filter((post) => post.pinned),
      opens,
      sectorsOf: (id) => sectors.get(id),
    },
    now,
  );
}
