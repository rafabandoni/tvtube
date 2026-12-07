import type { Catalog } from "@tvtube/core";

export interface LoadedCatalog {
  catalog: Catalog;
  /** serverTime - localTime, in ms, from the response's Date header. */
  clockOffset: number;
}

/**
 * Loads a channel catalog and estimates the device clock error from the HTTP
 * Date header, so a phone with a wrong clock still lands on the same program
 * as everyone else.
 */
export async function loadCatalog(channelId: string): Promise<LoadedCatalog> {
  const sent = Date.now();
  const res = await fetch(`${import.meta.env.BASE_URL}catalog/${channelId}.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`catálogo indisponível (HTTP ${res.status})`);
  const received = Date.now();
  const catalog = (await res.json()) as Catalog;
  const date = res.headers.get("date");
  let clockOffset = 0;
  if (date) {
    // Date has 1 s resolution; the +500 centers the truncation error.
    const server = Date.parse(date) + 500;
    const offset = server - (sent + received) / 2;
    // Only correct clearly wrong clocks; small offsets are mostly noise.
    if (Math.abs(offset) > 3000) clockOffset = offset;
  }
  return { catalog, clockOffset };
}
