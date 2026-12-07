/**
 * Freezes each channel's program for today and tomorrow (Brasília) into
 * apps/web/public/grade/<channelId>/<YYYY-MM-DD>.json, from the catalogs in
 * apps/web/public/catalog. Runs every evening at ~21h in GitHub Actions, right
 * after `npm run catalog`, so tomorrow's grade is published before midnight.
 *
 *   npm run grade                    # all channels
 *   npm run grade -- manual-do-mundo # one channel
 *
 * A day that already has a grade file is never rewritten: what is on air (or
 * was announced in the guide) does not change. Grades older than KEEP_DAYS are
 * deleted.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CHANNELS, buildDayGrade, dayIndexAt, dayKey, type Catalog } from "../packages/core/src/index.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CATALOG_DIR = join(ROOT, "apps/web/public/catalog");
const GRADE_DIR = join(ROOT, "apps/web/public/grade");
const KEEP_DAYS = 30;

const now = Date.now();
const today = dayIndexAt(now);
const oldest = dayKey(today - KEEP_DAYS);
const only = process.argv.slice(2);

for (const channel of CHANNELS.filter((c) => only.length === 0 || only.includes(c.id))) {
  const catalogFile = join(CATALOG_DIR, `${channel.id}.json`);
  if (!existsSync(catalogFile)) {
    console.warn(`⚠ ${channel.name}: sem catálogo em ${catalogFile}`);
    continue;
  }
  const catalog = JSON.parse(readFileSync(catalogFile, "utf8")) as Catalog;
  const dir = join(GRADE_DIR, channel.id);
  mkdirSync(dir, { recursive: true });

  for (const day of [today, today + 1]) {
    const file = join(dir, `${dayKey(day)}.json`);
    if (existsSync(file)) {
      console.log(`  ${channel.name} ${dayKey(day)}: já publicada, mantida`);
      continue;
    }
    const grade = buildDayGrade(channel, catalog.videos, day, now);
    writeFileSync(file, JSON.stringify(grade));
    const videos = grade.items.filter((i) => i.video).length;
    const last = grade.items[grade.items.length - 1];
    const pause = last && !last.video ? `, intervalo de ${Math.round((last.end - last.start) / 1000)} s no fim` : "";
    console.log(`✔ ${channel.name} ${dayKey(day)}: ${videos} vídeos${pause}`);
  }

  for (const name of readdirSync(dir)) {
    if (name.endsWith(".json") && name.slice(0, 10) < oldest) rmSync(join(dir, name));
  }
}
