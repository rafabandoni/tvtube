import { test } from "node:test";
import assert from "node:assert/strict";
import { CHANNELS } from "./channels.ts";
import { COMING_UP_MS, ChannelSchedule, DAY_MS, buildDayGrade, buildDaySchedule, dayIndexAt, dayKey, dayStart } from "./schedule.ts";
import type { Video } from "./types.ts";

const channel = CHANNELS[0]!;
const base = Date.parse("2026-12-06T12:00:00Z");

function makeCatalog(n: number): Video[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `vid${i}`,
    title: `Video ${i}`,
    duration: 120 + ((i * 97) % 1500),
    publishedAt: new Date(base - (i + 2) * 7 * DAY_MS).toISOString(),
  }));
}

test("day schedule is deterministic and covers the whole day", () => {
  const videos = makeCatalog(300);
  const day = dayIndexAt(base);
  const a = buildDaySchedule(channel, videos, day);
  const b = buildDaySchedule(channel, [...videos].reverse(), day);
  assert.deepEqual(a.map((i) => i.video?.id), b.map((i) => i.video?.id));
  assert.equal(a[0]!.start, dayStart(day));
  assert.equal(a[a.length - 1]!.end, dayStart(day) + DAY_MS);
  for (let i = 1; i < a.length; i++) assert.equal(a[i]!.start, a[i - 1]!.end);
  const ids = new Set(a.map((i) => i.video?.id));
  assert.equal(ids.size, a.length, "no repeats within a day when the catalog is large");
});

test("newer videos are picked more often", () => {
  const videos = makeCatalog(600);
  let newer = 0;
  let older = 0;
  const day0 = dayIndexAt(base);
  for (let d = 0; d < 30; d++) {
    for (const it of buildDaySchedule(channel, videos, day0 + d)) {
      if (!it.video) continue;
      const idx = Number(it.video.id.slice(3));
      if (idx < 100) newer++;
      else if (idx >= 500) older++;
    }
  }
  assert.ok(newer > older * 3, `newer=${newer} older=${older}`);
});

test("adding a video does not change days that started before it was published", () => {
  const videos = makeCatalog(200);
  const day = dayIndexAt(base);
  const before = buildDaySchedule(channel, videos, day);
  const fresh: Video = { id: "new", title: "New", duration: 600, publishedAt: new Date(base).toISOString() };
  const after = buildDaySchedule(channel, [fresh, ...videos], day);
  assert.deepEqual(after.map((i) => i.video?.id), before.map((i) => i.video?.id));
});

test("small catalogs repeat but never back to back", () => {
  const videos = makeCatalog(5);
  const items = buildDaySchedule(channel, videos, dayIndexAt(base));
  for (let i = 1; i < items.length; i++) assert.notEqual(items[i]!.video?.id, items[i - 1]!.video?.id);
});

test("nowPlaying gives offset and up next across midnight", () => {
  const s = new ChannelSchedule(channel, makeCatalog(300));
  const t = dayStart(dayIndexAt(base) + 1) - 60_000;
  const now = s.nowPlaying(t, 3)!;
  assert.ok(now.offset >= 0);
  assert.equal(now.upNext.length, 3);
  assert.equal(now.upNext[0]!.start, now.item.end);
});

test("the next program is only announced in the last seconds of the current one", () => {
  const s = new ChannelSchedule(channel, makeCatalog(300));
  const item = s.itemAt(base)!;
  const next = s.itemAt(item.end)!;
  assert.equal(s.comingUp(item.start), undefined);
  assert.equal(s.comingUp(item.end - COMING_UP_MS - 1), undefined);
  assert.deepEqual(s.comingUp(item.end - COMING_UP_MS), next);
  assert.deepEqual(s.comingUp(item.end - 1), next);
  // Across midnight too: the last slot of the day announces tomorrow's first.
  const last = s.day(dayIndexAt(base)).at(-1)!;
  assert.equal(s.comingUp(last.end - 1_000)!.start, dayStart(dayIndexAt(base) + 1));
});

test("no video is cut at midnight; only a short break may close the day", () => {
  for (const n of [3, 5, 40, 300]) {
    const videos = makeCatalog(n);
    const day0 = dayIndexAt(base);
    for (let d = 0; d < 20; d++) {
      const items = buildDaySchedule(channel, videos, day0 + d);
      const finish = dayStart(day0 + d) + DAY_MS;
      assert.equal(items[items.length - 1]!.end, finish);
      items.forEach((it, i) => {
        if (it.video) assert.equal(it.end - it.start, it.video.duration * 1000, "video plays in full");
        else {
          assert.equal(i, items.length - 1, "break only at the end of the day");
          // Shorter than any video that could have aired there (no back-to-back repeat).
          const prev = items[i - 1]?.video?.id;
          const shortest = Math.min(...videos.filter((v) => v.id !== prev).map((v) => v.duration));
          assert.ok(it.end - it.start < shortest * 1000, "break shorter than any video");
        }
      });
    }
  }
});

test("dayKey is the date in Brasília", () => {
  // 2026-12-07 02:59 UTC is still Dec 6 in Brasília.
  assert.equal(dayKey(dayIndexAt(Date.parse("2026-12-07T02:59:00Z"))), "2026-12-06");
  assert.equal(dayKey(dayIndexAt(Date.parse("2026-12-07T03:00:00Z"))), "2026-12-07");
});

test("a frozen grade wins over the catalog", () => {
  const videos = makeCatalog(300);
  const day = dayIndexAt(base);
  const grade = buildDayGrade(channel, makeCatalog(50), day);
  const s = new ChannelSchedule(channel, videos);
  assert.notDeepEqual(s.day(day), grade.items);
  s.addGrade(grade);
  assert.deepEqual(s.day(day), grade.items);
  assert.equal(s.itemAt(dayStart(day))!.video!.id, grade.items[0]!.video!.id);

  const onlyGrades = new ChannelSchedule(channel);
  onlyGrades.addGrade(grade);
  assert.ok(onlyGrades.hasDay(day));
  assert.ok(!onlyGrades.hasDay(day + 1));
  assert.equal(onlyGrades.itemAt(dayStart(day + 1)), undefined);
});
