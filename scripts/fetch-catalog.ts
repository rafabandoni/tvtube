/**
 * Fetches a channel's videos with the YouTube Data API v3 and writes
 * apps/web/public/catalog/<channelId>.json.
 *
 *   npm run catalog                                # all channels
 *   npm run catalog -- manual-do-mundo             # one channel
 *   npm run catalog -- --completo [manual-do-mundo] # force a full fetch
 *
 * Two modes (rules in packages/core/src/catalog.ts):
 * - daily: lists only the newest uploads, until one already in the catalog,
 *   and adds them. ~3 quota units per channel.
 * - full: re-checks every upload, dropping deleted/private/non-embeddable
 *   videos. ~2 units per 50 videos. Once a week per channel, whenever a
 *   channel has no catalog yet, and when the catalog rules changed.
 * Both modes keep only landscape videos: Shorts and other vertical videos are
 * left out.
 * The daily free quota is 10,000 units.
 *
 * Needs YOUTUBE_API_KEY in the environment or in a .env file at the repo root.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CATALOG_RULES_VERSION,
  CHANNELS,
  isLandscape,
  mergeVideos,
  needsFullRefresh,
  unseenUploads,
  type Catalog,
  type ChannelConfig,
  type Video,
} from "../packages/core/src/index.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "apps/web/public/catalog");
const API = "https://www.googleapis.com/youtube/v3";

function loadEnv() {
  const file = join(ROOT, ".env");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, "");
  }
}

loadEnv();
const KEY = process.env.YOUTUBE_API_KEY;
if (!KEY) {
  console.error("Defina YOUTUBE_API_KEY (no ambiente ou em .env na raiz do projeto).");
  process.exit(1);
}

let quota = 0;

async function api(path: string, params: Record<string, string>): Promise<any> {
  const url = `${API}/${path}?${new URLSearchParams({ ...params, key: KEY! })}`;
  const r = await fetch(url);
  quota++; // channels, playlistItems and videos list calls cost 1 unit each
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status} ${await r.text()}`);
  return r.json();
}

/** ISO 8601 duration (PT1H2M3S) to seconds. */
function parseIsoDuration(s: string): number {
  const m = s.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  const [, d, h, min, sec] = m.map((x) => Number(x ?? 0));
  return d! * 86400 + h! * 3600 + min! * 60 + sec!;
}

function readCatalog(file: string): Catalog | null {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Catalog;
  } catch {
    return null;
  }
}

/** Upload ids, newest first; with `known`, stops at the first id already in it. */
async function listUploads(playlistId: string, known?: ReadonlySet<string>): Promise<string[]> {
  const ids: string[] = [];
  let pageToken = "";
  do {
    const page = await api("playlistItems", {
      part: "contentDetails",
      playlistId,
      maxResults: "50",
      ...(pageToken ? { pageToken } : {}),
    });
    const pageIds: string[] = page.items.map((i: any) => i.contentDetails.videoId);
    if (known) {
      const { ids: unseen, reachedKnown } = unseenUploads(pageIds, known);
      ids.push(...unseen);
      if (reachedKnown) break;
    } else {
      ids.push(...pageIds);
    }
    pageToken = page.nextPageToken ?? "";
    process.stdout.write(`\r  ${ids.length} vídeos listados...`);
  } while (pageToken);
  process.stdout.write("\n");
  return ids;
}

/**
 * Details for the given ids, keeping only public, embeddable, non-live,
 * landscape videos playable in Brazil. `vertical` counts the Shorts and other
 * vertical videos left out (also counted in `skipped`).
 */
async function fetchVideos(ids: string[]): Promise<{ videos: Video[]; skipped: number; vertical: number }> {
  const videos: Video[] = [];
  let skipped = 0;
  let vertical = 0;
  for (let i = 0; i < ids.length; i += 50) {
    const batch = await api("videos", {
      // `player` with maxHeight reports the player size, i.e. the video's
      // aspect ratio. Same quota cost: a videos call is 1 unit whatever parts.
      part: "snippet,contentDetails,status,player",
      maxHeight: "720",
      id: ids.slice(i, i + 50).join(","),
    });
    for (const v of batch.items) {
      const ok =
        v.status.embeddable &&
        v.status.privacyStatus === "public" &&
        v.snippet.liveBroadcastContent === "none" &&
        !v.contentDetails.regionRestriction?.blocked?.includes("BR");
      if (!ok) {
        skipped++;
        continue;
      }
      if (!isLandscape(Number(v.player?.embedWidth), Number(v.player?.embedHeight))) {
        skipped++;
        vertical++;
        continue;
      }
      videos.push({
        id: v.id,
        title: v.snippet.title,
        duration: parseIsoDuration(v.contentDetails.duration),
        publishedAt: v.snippet.publishedAt,
      });
    }
  }
  return { videos, skipped, vertical };
}

async function updateChannel(channel: ChannelConfig, forceFull: boolean) {
  const file = join(OUT_DIR, `${channel.id}.json`);
  const previous = readCatalog(file);
  const now = Date.now();
  const full = forceFull || !previous || needsFullRefresh(channel, previous, now);
  console.log(`▶ ${channel.name} (${channel.youtubeHandle}) — busca ${full ? "completa" : "diária"}`);
  const startQuota = quota;

  const ch = await api("channels", { part: "id,contentDetails", forHandle: channel.youtubeHandle });
  const youtubeChannelId: string = ch.items[0].id;
  const uploads: string = ch.items[0].contentDetails.relatedPlaylists.uploads;

  let catalog: Catalog;
  let summary: string;
  if (full) {
    const { videos, skipped, vertical } = await fetchVideos(await listUploads(uploads));
    catalog = {
      channelId: channel.id,
      youtubeChannelId,
      fetchedAt: new Date(now).toISOString(),
      fullFetchedAt: new Date(now).toISOString(),
      rulesVersion: CATALOG_RULES_VERSION,
      videos: mergeVideos([], videos),
    };
    const kept = new Set(videos.map((v) => v.id));
    const removed = previous ? previous.videos.filter((v) => !kept.has(v.id)).length : 0;
    summary = `${videos.length} vídeos (${skipped} ignorados: ${vertical} verticais/shorts, o resto sem embed, privados ou lives; ${removed} saíram do catálogo)`;
  } else {
    const prev = previous!;
    const { videos, skipped, vertical } = await fetchVideos(
      await listUploads(uploads, new Set(prev.videos.map((v) => v.id))),
    );
    catalog = {
      ...prev,
      youtubeChannelId,
      fetchedAt: new Date(now).toISOString(),
      videos: mergeVideos(prev.videos, videos),
    };
    summary = `${videos.length} novos (${skipped} ignorados, ${vertical} verticais/shorts), ${catalog.videos.length} no total`;
  }

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(file, JSON.stringify(catalog));
  console.log(`  ✔ ${summary}, ${quota - startQuota} unidades de cota → ${file}`);
}

const args = process.argv.slice(2);
const forceFull = args.includes("--completo");
const only = args.filter((a) => !a.startsWith("--"));
for (const channel of CHANNELS.filter((c) => only.length === 0 || only.includes(c.id))) {
  await updateChannel(channel, forceFull);
}
console.log(`Total: ${quota} unidades de cota (limite diário: 10.000).`);
