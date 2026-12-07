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
}

export const DEFAULT_SETTINGS: ViewerSettings = {
  captions: { mode: "off", translateTo: "en", fontSize: 0 },
};

/** Accepts anything (e.g. old or hand-edited storage) and returns valid settings. */
export function normalizeSettings(raw: unknown): ViewerSettings {
  const c: Partial<Record<keyof ViewerSettings["captions"], unknown>> =
    (raw as { captions?: Record<string, unknown> } | null)?.captions ?? {};
  const d = DEFAULT_SETTINGS.captions;
  const mode: CaptionMode = c.mode === "original" || c.mode === "translated" ? c.mode : d.mode;
  const translateTo = typeof c.translateTo === "string" && /^[a-zA-Z-]{2,10}$/.test(c.translateTo) ? c.translateTo : d.translateTo;
  const fontSize = CAPTION_SIZES.some((s) => s.value === c.fontSize) ? (c.fontSize as number) : d.fontSize;
  return { captions: { mode, translateTo, fontSize } };
}
