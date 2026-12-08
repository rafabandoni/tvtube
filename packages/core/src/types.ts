/** A single YouTube video in a channel's catalog. */
export interface Video {
  /** YouTube video id. */
  id: string;
  title: string;
  /** Duration in seconds. */
  duration: number;
  /**
   * Approximate publish date (ISO 8601). YouTube's channel listing only exposes
   * relative ages ("há 3 meses"), so this is an estimate good to ~a week.
   */
  publishedAt: string;
}

/** Catalog file served at /catalog/<channelId>.json. */
export interface Catalog {
  channelId: string;
  youtubeChannelId: string;
  /** ISO timestamp of when the catalog was fetched. */
  fetchedAt: string;
  /**
   * ISO timestamp of the last full fetch (every upload re-checked). Daily
   * fetches in between only add new uploads. Missing on older catalogs.
   */
  fullFetchedAt?: string;
  /**
   * CATALOG_RULES_VERSION of the last full fetch. Missing on catalogs built
   * before vertical videos were filtered out.
   */
  rulesVersion?: number;
  /** Newest first. */
  videos: Video[];
}

/** Static description of a TV channel. */
export interface ChannelConfig {
  /** Our own slug, used in URLs and file names. */
  id: string;
  name: string;
  /** Channel number shown in the UI, like on a TV. */
  number: number;
  /** YouTube handle, e.g. "@manualdomundo". */
  youtubeHandle: string;
  /** Spoken language of the videos (BCP-47), used as the caption source. */
  language: string;
  /**
   * Recency bias: a video this many days older than another has half its
   * chance of being picked.
   */
  halfLifeDays: number;
  /** Minimum relative weight so even the oldest videos still show up. */
  minWeight: number;
  /** Videos shorter than this (seconds) are left out. */
  minDuration: number;
  /** Videos longer than this (seconds) are left out (long lives, etc.). */
  maxDuration: number;
}

/** One programmed slot in the schedule. */
export interface ScheduleItem {
  /**
   * The video on air, or null for a station break: the few minutes at the end
   * of the day that no remaining video fits into.
   */
  video: Video | null;
  /** Epoch ms when this slot starts. */
  start: number;
  /** Epoch ms when this slot ends. */
  end: number;
}

/**
 * A channel's frozen program for one broadcast day, generated the evening
 * before (scripts/build-grade.ts) and served at /grade/<channelId>/<date>.json.
 */
export interface DayGrade {
  channelId: string;
  /** Broadcast day in Brasília, YYYY-MM-DD (see dayKey). */
  date: string;
  /** Day index (see dayIndexAt). */
  day: number;
  /** ISO timestamp of when the grade was generated. */
  generatedAt: string;
  /** Slots from 00:00 to 24:00, back to back. */
  items: ScheduleItem[];
}

/** What is on air at a given instant. */
export interface NowPlaying {
  item: ScheduleItem;
  /** Seconds into the video that should be playing right now. */
  offset: number;
  /** Following slots, for an "a seguir" list. */
  upNext: ScheduleItem[];
}
