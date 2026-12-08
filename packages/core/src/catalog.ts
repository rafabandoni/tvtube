import { dayIndexAt } from "./schedule.ts";
import type { Catalog, ChannelConfig, Video } from "./types.ts";

/**
 * Catalog refresh policy, used by scripts/fetch-catalog.ts.
 *
 * A daily fetch only lists the newest uploads (until it reaches a video the
 * catalog already has): a few quota units per channel. Once a week each
 * channel gets a full fetch that re-checks every upload, dropping videos that
 * were deleted, made private or had embedding turned off. Channels are spread
 * over the week by number so the full fetches do not all land on one day.
 */
export const FULL_REFRESH_DAYS = 7;

/** Broadcast day of the week (0–6) on which this channel gets its full fetch. */
export function fullRefreshSlot(channel: Pick<ChannelConfig, "number">): number {
  return channel.number % FULL_REFRESH_DAYS;
}

/**
 * Whether the channel's next fetch must be a full one: no catalog yet, never
 * fully fetched, the last full fetch is a week old, or today is the channel's
 * slot and it has not been fully fetched today.
 */
export function needsFullRefresh(
  channel: Pick<ChannelConfig, "number">,
  catalog: Pick<Catalog, "fullFetchedAt"> | null,
  now: number,
): boolean {
  if (!catalog?.fullFetchedAt) return true;
  const last = Date.parse(catalog.fullFetchedAt);
  if (Number.isNaN(last)) return true;
  const today = dayIndexAt(now);
  const lastDay = dayIndexAt(last);
  if (today - lastDay >= FULL_REFRESH_DAYS) return true;
  return lastDay < today && today % FULL_REFRESH_DAYS === fullRefreshSlot(channel);
}

/**
 * Splits one page of the uploads playlist (newest first) into the ids not yet
 * in the catalog. `reachedKnown` is true once a known id shows up: everything
 * after it is already in the catalog, so the listing can stop.
 */
export function unseenUploads(pageIds: string[], known: ReadonlySet<string>): { ids: string[]; reachedKnown: boolean } {
  const ids: string[] = [];
  for (const id of pageIds) {
    if (known.has(id)) return { ids, reachedKnown: true };
    ids.push(id);
  }
  return { ids, reachedKnown: false };
}

/** Adds (or updates) videos in a catalog's list, newest first. */
export function mergeVideos(existing: Video[], added: Video[]): Video[] {
  const byId = new Map(existing.map((v) => [v.id, v]));
  for (const v of added) byId.set(v.id, v);
  return [...byId.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
