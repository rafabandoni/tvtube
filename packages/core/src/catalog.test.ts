import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CATALOG_RULES_VERSION,
  FULL_REFRESH_DAYS,
  fullRefreshSlot,
  isLandscape,
  mergeVideos,
  needsFullRefresh,
  unseenUploads,
} from "./catalog.ts";
import { CHANNELS } from "./channels.ts";
import { dayStart } from "./schedule.ts";
import type { Video } from "./types.ts";

const HOUR = 3_600_000;
const iso = (t: number) => new Date(t).toISOString();
const channel = { number: 3 }; // slot 3
/** A broadcast day whose weekday slot is `slot`, at 21h Brasília. */
const evening = (slot: number, weeks = 2900) => dayStart(weeks * FULL_REFRESH_DAYS + slot) + 18 * HOUR;
/** A catalog last fully fetched at `t` under the current rules. */
const fetched = (t: number) => ({ fullFetchedAt: iso(t), rulesVersion: CATALOG_RULES_VERSION });

test("full fetch when there is no catalog or it was never fully fetched", () => {
  const now = evening(0);
  assert.equal(needsFullRefresh(channel, null, now), true);
  assert.equal(needsFullRefresh(channel, {}, now), true);
  assert.equal(needsFullRefresh(channel, { fullFetchedAt: "lixo" }, now), true);
});

test("full fetch when the catalog was built under older rules", () => {
  const full = evening(3);
  const day = full + 24 * HOUR;
  assert.equal(needsFullRefresh(channel, { fullFetchedAt: iso(full) }, day), true);
  assert.equal(needsFullRefresh(channel, { fullFetchedAt: iso(full), rulesVersion: CATALOG_RULES_VERSION - 1 }, day), true);
  assert.equal(needsFullRefresh(channel, fetched(full), day), false);
});

test("only landscape videos qualify", () => {
  assert.equal(isLandscape(1280, 720), true);
  assert.equal(isLandscape(960, 720), true); // 4:3
  assert.equal(isLandscape(405, 720), false); // Shorts
  assert.equal(isLandscape(720, 720), false); // square
  assert.equal(isLandscape(undefined, undefined), true); // size unknown: keep
  assert.equal(isLandscape(Number(undefined), Number(undefined)), true);
});

test("daily fetch between weekly full fetches", () => {
  const full = evening(3);
  for (let d = 1; d < FULL_REFRESH_DAYS; d++) {
    assert.equal(needsFullRefresh(channel, fetched(full), full + d * 24 * HOUR), false, `day +${d}`);
  }
  assert.equal(needsFullRefresh(channel, fetched(full), full + 7 * 24 * HOUR), true);
});

test("a second run on the slot day does not repeat the full fetch", () => {
  const full = evening(3);
  assert.equal(needsFullRefresh(channel, fetched(full), full + HOUR), false);
});

test("a missed slot is caught up after a week", () => {
  const full = evening(5); // first full fetch landed off-slot
  // Reaches slot 3 five days later and re-aligns there.
  assert.equal(needsFullRefresh(channel, fetched(full), full + 5 * 24 * HOUR), true);
  // If that run failed, the week-old rule still forces it.
  assert.equal(needsFullRefresh(channel, fetched(full), full + 7 * 24 * HOUR), true);
});

test("channels are spread over the week", () => {
  const perSlot = new Map<number, number>();
  for (const c of CHANNELS) perSlot.set(fullRefreshSlot(c), (perSlot.get(fullRefreshSlot(c)) ?? 0) + 1);
  assert.ok(Math.max(...perSlot.values()) <= Math.ceil(CHANNELS.length / FULL_REFRESH_DAYS));
});

test("listing stops at the first known upload", () => {
  const known = new Set(["c", "d"]);
  assert.deepEqual(unseenUploads(["a", "b", "c", "d", "e"], known), { ids: ["a", "b"], reachedKnown: true });
  assert.deepEqual(unseenUploads(["c", "x"], known), { ids: [], reachedKnown: true });
  assert.deepEqual(unseenUploads(["a", "b"], known), { ids: ["a", "b"], reachedKnown: false });
});

test("merging adds new videos, updates existing ones and keeps newest first", () => {
  const v = (id: string, publishedAt: string, title = id): Video => ({ id, title, duration: 60, publishedAt });
  const merged = mergeVideos(
    [v("old", "2026-01-01T00:00:00Z"), v("mid", "2026-06-01T00:00:00Z")],
    [v("new", "2026-12-01T00:00:00Z"), v("mid", "2026-06-01T00:00:00Z", "novo título")],
  );
  assert.deepEqual(
    merged.map((x) => [x.id, x.title]),
    [["new", "new"], ["mid", "novo título"], ["old", "old"]],
  );
});
