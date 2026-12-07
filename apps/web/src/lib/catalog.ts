import { dayKey, type Catalog, type DayGrade } from "@tvtube/core";

export interface Loaded<T> {
  data: T;
  /** serverTime - localTime, in ms, from the response's Date header. */
  clockOffset: number;
}

/**
 * Fetches a static JSON file and estimates the device clock error from the
 * HTTP Date header, so a phone with a wrong clock still lands on the same
 * program as everyone else.
 */
async function fetchJson<T>(path: string): Promise<Loaded<T>> {
  const sent = Date.now();
  const res = await fetch(`${import.meta.env.BASE_URL}${path}`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path} indisponível (HTTP ${res.status})`);
  const received = Date.now();
  // The dev server answers unknown paths with index.html: that fails here.
  const data = (await res.json()) as T;
  const date = res.headers.get("date");
  let clockOffset = 0;
  if (date) {
    // Date has 1 s resolution; the +500 centers the truncation error.
    const server = Date.parse(date) + 500;
    const offset = server - (sent + received) / 2;
    // Only correct clearly wrong clocks; small offsets are mostly noise.
    if (Math.abs(offset) > 3000) clockOffset = offset;
  }
  return { data, clockOffset };
}

/** A channel's full catalog: the fallback when a day has no frozen grade. */
export function loadCatalog(channelId: string): Promise<Loaded<Catalog>> {
  return fetchJson<Catalog>(`catalog/${channelId}.json`);
}

/** A channel's frozen program for one broadcast day. */
export async function loadGrade(channelId: string, day: number): Promise<Loaded<DayGrade>> {
  const loaded = await fetchJson<DayGrade>(`grade/${channelId}/${dayKey(day)}.json`);
  if (loaded.data.day !== day || !Array.isArray(loaded.data.items)) throw new Error("grade inválida");
  return loaded;
}
