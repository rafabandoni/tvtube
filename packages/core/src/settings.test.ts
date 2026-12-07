import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, normalizeSettings } from "./settings.ts";

test("missing or broken settings fall back to defaults", () => {
  assert.deepEqual(normalizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings("lixo"), DEFAULT_SETTINGS);
  assert.deepEqual(
    normalizeSettings({ captions: { mode: "sim", translateTo: "<script>", fontSize: 99 } }),
    DEFAULT_SETTINGS,
  );
});

test("valid settings are kept", () => {
  const s = { captions: { mode: "translated" as const, translateTo: "es", fontSize: 2 } };
  assert.deepEqual(normalizeSettings(s), s);
});
