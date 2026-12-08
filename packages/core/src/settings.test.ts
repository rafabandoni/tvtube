import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, normalizeSettings, stepVolume } from "./settings.ts";

test("missing or broken settings fall back to defaults", () => {
  assert.deepEqual(normalizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings("lixo"), DEFAULT_SETTINGS);
  assert.deepEqual(
    normalizeSettings({ captions: { mode: "sim", translateTo: "<script>", fontSize: 99 }, volume: "alto" }),
    DEFAULT_SETTINGS,
  );
});

test("valid settings are kept", () => {
  const s = { captions: { mode: "translated" as const, translateTo: "es", fontSize: 2 }, volume: 35 };
  assert.deepEqual(normalizeSettings(s), s);
});

test("volume is kept between 0 and 100", () => {
  assert.equal(normalizeSettings({ volume: 150 }).volume, 100);
  assert.equal(normalizeSettings({ volume: -5 }).volume, 0);
  assert.equal(normalizeSettings({ volume: 42.6 }).volume, 43);
  assert.equal(normalizeSettings({ volume: Number.NaN }).volume, DEFAULT_SETTINGS.volume);
  // Settings saved before the volume control existed.
  assert.equal(normalizeSettings({ captions: { mode: "off" } }).volume, DEFAULT_SETTINGS.volume);
});

test("volume steps stop at the limits", () => {
  assert.equal(stepVolume(50, 1), 60);
  assert.equal(stepVolume(95, 1), 100);
  assert.equal(stepVolume(5, -1), 0);
  assert.equal(stepVolume(0, -1), 0);
});
