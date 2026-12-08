import { hashString, mulberry32 } from "./random.ts";
import type { ChannelConfig, DayGrade, NowPlaying, ScheduleItem, Video } from "./types.ts";

export const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * The broadcast day starts at midnight in Brasília (UTC-3, no DST since 2019),
 * which is 03:00 UTC.
 */
/**
 * How long before the end of a program the next one is announced. Viewers
 * never see the full lineup (they could pick a video and leave for YouTube),
 * only the next title in the last seconds of the current one.
 */
export const COMING_UP_MS = 15_000;

export const DAY_START_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;

export function dayIndexAt(t: number): number {
  return Math.floor((t - DAY_START_UTC_OFFSET_MS) / DAY_MS);
}

export function dayStart(dayIndex: number): number {
  return dayIndex * DAY_MS + DAY_START_UTC_OFFSET_MS;
}

/** The broadcast day's date in Brasília, as YYYY-MM-DD. */
export function dayKey(dayIndex: number): string {
  return new Date(dayIndex * DAY_MS).toISOString().slice(0, 10);
}

/** Title to show for a slot ("Intervalo" for a station break). */
export function slotTitle(item: ScheduleItem): string {
  return item.video?.title ?? "Intervalo";
}

/** Relative chance of a video being picked on a day starting at `at`. */
export function recencyWeight(channel: ChannelConfig, video: Video, at: number): number {
  const ageDays = Math.max(0, (at - Date.parse(video.publishedAt)) / DAY_MS);
  return Math.max(channel.minWeight, Math.pow(0.5, ageDays / channel.halfLifeDays));
}

/**
 * Weighted random order of the videos for one day (Efraimidis–Spirakis:
 * key = u^(1/w), sorted descending). Each video's random number comes from its
 * own id, so adding a new video to the catalog does not reshuffle the others.
 */
function weightedOrder(channel: ChannelConfig, videos: Video[], day: number, round: number): Video[] {
  const at = dayStart(day);
  return videos
    .map((video) => {
      const u = mulberry32(hashString(`${channel.id}:${day}:${round}:${video.id}`))();
      const w = recencyWeight(channel, video, at);
      return { video, key: Math.log(Math.max(u, 1e-12)) / w };
    })
    .sort((a, b) => b.key - a.key)
    .map((e) => e.video);
}

export function eligibleVideos(channel: ChannelConfig, videos: Video[], day: number): Video[] {
  const at = dayStart(day);
  return videos.filter(
    (v) =>
      v.duration >= channel.minDuration &&
      v.duration <= channel.maxDuration &&
      // Only videos published before the day began: a catalog refresh during
      // the day must not change what everyone is watching.
      Date.parse(v.publishedAt) < at,
  );
}

/**
 * Builds the full program for one broadcast day, from 00:00 to 24:00 in
 * Brasília. The same inputs always give the same schedule, on any device, with
 * no server involved.
 *
 * No video is cut at midnight. Near the end of the day the next video that
 * still fits is picked; if none of the day's remaining videos fits, a short one
 * already shown today is repeated; and the last seconds that nothing fits into
 * become a station break (video: null).
 */
export function buildDaySchedule(channel: ChannelConfig, videos: Video[], day: number): ScheduleItem[] {
  const pool = eligibleVideos(channel, videos, day);
  const begin = dayStart(day);
  const finish = begin + DAY_MS;
  const items: ScheduleItem[] = [];
  if (pool.length === 0) return items;

  let t = begin;
  let round = 0;
  let queue = weightedOrder(channel, pool, day, round);
  while (t < finish) {
    const lastId = items[items.length - 1]?.video?.id;
    if (queue.length === 0) {
      // Small catalog: start another pass (videos may repeat in the day).
      queue = weightedOrder(channel, pool, day, ++round);
      if (queue[0]?.id === lastId && queue.length > 1) queue.push(queue.shift()!);
    }
    const remaining = (finish - t) / 1000;
    const fits = (v: Video) => v.duration <= remaining;
    let video: Video | undefined;
    const idx = queue.findIndex(fits);
    if (idx !== -1) [video] = queue.splice(idx, 1);
    else video = weightedOrder(channel, pool, day, ++round).find((v) => fits(v) && v.id !== lastId);

    if (!video) {
      items.push({ video: null, start: t, end: finish });
      break;
    }
    const end = t + video.duration * 1000;
    items.push({ video, start: t, end });
    t = end;
  }
  return items;
}

/**
 * A channel's schedule. Days come from frozen grades (DayGrade, generated the
 * evening before) when available, otherwise they are computed from the
 * catalog. Platform independent: web, React Native and TV apps can all use it.
 */
export class ChannelSchedule {
  private readonly cache = new Map<number, ScheduleItem[]>();
  private readonly grades = new Map<number, ScheduleItem[]>();
  private readonly channel: ChannelConfig;
  private videos: Video[] | null;

  /** `videos` may be null when only frozen grades are used. */
  constructor(channel: ChannelConfig, videos: Video[] | null = null) {
    this.channel = channel;
    this.videos = videos;
  }

  /** Adds a frozen day; it wins over the schedule computed from the catalog. */
  addGrade(grade: DayGrade): void {
    this.grades.set(grade.day, grade.items);
    if (this.grades.size > 4) this.grades.delete(Math.min(...this.grades.keys()));
  }

  /** Sets the catalog used for days that have no frozen grade. */
  setCatalog(videos: Video[]): void {
    this.videos = videos;
    this.cache.clear();
  }

  hasCatalog(): boolean {
    return this.videos !== null;
  }

  hasGrade(day: number): boolean {
    return this.grades.has(day);
  }

  /** Whether a day can be shown (frozen grade or catalog available). */
  hasDay(day: number): boolean {
    return this.grades.has(day) || this.videos !== null;
  }

  day(day: number): ScheduleItem[] {
    const frozen = this.grades.get(day);
    if (frozen) return frozen;
    if (!this.videos) return [];
    let items = this.cache.get(day);
    if (!items) {
      items = buildDaySchedule(this.channel, this.videos, day);
      this.cache.set(day, items);
      if (this.cache.size > 4) this.cache.delete(this.cache.keys().next().value!);
    }
    return items;
  }

  /** The slot on air at time `t` (epoch ms), or undefined if the channel is empty. */
  itemAt(t: number): ScheduleItem | undefined {
    const items = this.day(dayIndexAt(t));
    let lo = 0;
    let hi = items.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const it = items[mid]!;
      if (t < it.start) hi = mid - 1;
      else if (t >= it.end) lo = mid + 1;
      else return it;
    }
    return undefined;
  }

  /** The `count` slots after the one on air at `t`, crossing into the next day if needed. */
  upNext(t: number, count: number): ScheduleItem[] {
    const out: ScheduleItem[] = [];
    let cursor = this.itemAt(t)?.end ?? t;
    while (out.length < count) {
      const next = this.itemAt(cursor);
      if (!next) break;
      out.push(next);
      cursor = next.end;
    }
    return out;
  }

  /**
   * The slot that starts next, but only during the last `leadMs` of the one
   * on air at `t`; undefined the rest of the time.
   */
  comingUp(t: number, leadMs = COMING_UP_MS): ScheduleItem | undefined {
    const item = this.itemAt(t);
    if (!item || item.end - t > leadMs) return undefined;
    return this.itemAt(item.end);
  }

  nowPlaying(t: number, upNextCount = 5): NowPlaying | undefined {
    const item = this.itemAt(t);
    if (!item) return undefined;
    return { item, offset: (t - item.start) / 1000, upNext: this.upNext(t, upNextCount) };
  }
}

/** Freezes one day of a channel's schedule into a grade file. */
export function buildDayGrade(channel: ChannelConfig, videos: Video[], day: number, now = Date.now()): DayGrade {
  return {
    channelId: channel.id,
    date: dayKey(day),
    day,
    generatedAt: new Date(now).toISOString(),
    items: buildDaySchedule(channel, videos, day),
  };
}
