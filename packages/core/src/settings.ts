/**
 * Viewer preferences. Platform independent: each app stores them its own way
 * (localStorage on the web, AsyncStorage on React Native).
 */

export type CaptionMode = "off" | "original" | "translated";

/** YouTube caption font sizes: -1 (small) to 3 (huge); 0 is the default. */
export const CAPTION_SIZES = [
  { value: -1, label: "Pequena" },
  { value: 0, label: "Normal" },
  { value: 1, label: "Grande" },
  { value: 2, label: "Muito grande" },
  { value: 3, label: "Enorme" },
] as const;

/** Shown first in the translation list; the player offers ~150 more. */
export const COMMON_LANGUAGES = [
  { code: "en", name: "Inglês" },
  { code: "es", name: "Espanhol" },
  { code: "fr", name: "Francês" },
  { code: "it", name: "Italiano" },
  { code: "de", name: "Alemão" },
  { code: "ja", name: "Japonês" },
] as const;

export interface ViewerSettings {
  captions: {
    mode: CaptionMode;
    /** Target language when mode is "translated". */
    translateTo: string;
    fontSize: number;
  };
  /** Player volume, 0 to 100. Muting is separate (autoplay always starts muted). */
  volume: number;
}

export const DEFAULT_SETTINGS: ViewerSettings = {
  captions: { mode: "off", translateTo: "en", fontSize: 0 },
  volume: 100,
};

/** How much one key press (+ / -) changes the volume. */
export const VOLUME_STEP = 10;

/** Clamps any value to a whole volume between 0 and 100. */
export function clampVolume(v: number): number {
  return Number.isFinite(v) ? Math.round(Math.min(100, Math.max(0, v))) : DEFAULT_SETTINGS.volume;
}

/** Volume after one step up (+1) or down (-1). */
export function stepVolume(v: number, dir: 1 | -1): number {
  return clampVolume(v + dir * VOLUME_STEP);
}

/** Accepts anything (e.g. old or hand-edited storage) and returns valid settings. */
export function normalizeSettings(raw: unknown): ViewerSettings {
  const c: Partial<Record<keyof ViewerSettings["captions"], unknown>> =
    (raw as { captions?: Record<string, unknown> } | null)?.captions ?? {};
  const d = DEFAULT_SETTINGS.captions;
  const mode: CaptionMode = c.mode === "original" || c.mode === "translated" ? c.mode : d.mode;
  const translateTo = typeof c.translateTo === "string" && /^[a-zA-Z-]{2,10}$/.test(c.translateTo) ? c.translateTo : d.translateTo;
  const fontSize = CAPTION_SIZES.some((s) => s.value === c.fontSize) ? (c.fontSize as number) : d.fontSize;
  const v = (raw as { volume?: unknown } | null)?.volume;
  const volume = typeof v === "number" ? clampVolume(v) : DEFAULT_SETTINGS.volume;
  return { captions: { mode, translateTo, fontSize }, volume };
}
