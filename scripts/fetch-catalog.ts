/**
 * Fetches a channel's videos with the YouTube Data API v3 and writes
 * apps/web/public/catalog/<channelId>.json.
 *
 *   npm run catalog                    # all channels
 *   npm run catalog -- manual-do-mundo # one channel
 *
 * Needs YOUTUBE_API_KEY in the environment or in a .env file at the repo root.
 * Cost: ~2 quota units per 50 videos (the daily free quota is 10,000).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CHANNELS, type Catalog, type ChannelConfig, type Video } from "../packages/core/src/index.ts";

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

async function api(path: string, params: Record<string, string>): Promise<any> {
  const url = `${API}/${path}?${new URLSearchParams({ ...params, key: KEY! })}`;
  const r = await fetch(url);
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

async function updateChannel(channel: ChannelConfig) {
  console.log(`▶ ${channel.name} (${channel.youtubeHandle})`);

  const ch = await api("channels", { part: "id,contentDetails", forHandle: channel.youtubeHandle });
  const youtubeChannelId: string = ch.items[0].id;
  const uploads: string = ch.items[0].contentDetails.relatedPlaylists.uploads;

  const ids: string[] = [];
  let pageToken = "";
  do {
    const page = await api("playlistItems", {
      part: "contentDetails",
      playlistId: uploads,
      maxResults: "50",
      ...(pageToken ? { pageToken } : {}),
    });
    ids.push(...page.items.map((i: any) => i.contentDetails.videoId));
    pageToken = page.nextPageToken ?? "";
    process.stdout.write(`\r  ${ids.length} vídeos listados...`);
  } while (pageToken);
  process.stdout.write("\n");

  const videos: Video[] = [];
  let skipped = 0;
  for (let i = 0; i < ids.length; i += 50) {
    const batch = await api("videos", {
      part: "snippet,contentDetails,status",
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
      videos.push({
        id: v.id,
        title: v.snippet.title,
        duration: parseIsoDuration(v.contentDetails.duration),
        publishedAt: v.snippet.publishedAt,
      });
    }
  }
  videos.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const catalog: Catalog = { channelId: channel.id, youtubeChannelId, fetchedAt: new Date().toISOString(), videos };
  mkdirSync(OUT_DIR, { recursive: true });
  const file = join(OUT_DIR, `${channel.id}.json`);
  writeFileSync(file, JSON.stringify(catalog));
  console.log(`  ✔ ${videos.length} vídeos (${skipped} ignorados: sem embed, privados ou lives) → ${file}`);
}

const only = process.argv.slice(2);
for (const channel of CHANNELS.filter((c) => only.length === 0 || only.includes(c.id))) {
  await updateChannel(channel);
}
