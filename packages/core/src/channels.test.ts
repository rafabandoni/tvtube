import { test } from "node:test";
import assert from "node:assert/strict";
import { CHANNELS } from "./channels.ts";

test("channel ids and numbers are unique", () => {
  assert.equal(new Set(CHANNELS.map((c) => c.id)).size, CHANNELS.length);
  assert.equal(new Set(CHANNELS.map((c) => c.number)).size, CHANNELS.length);
});

test("channel ids are URL-safe slugs", () => {
  for (const c of CHANNELS) assert.match(c.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});
