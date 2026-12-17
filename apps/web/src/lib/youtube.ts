/** Minimal typings and loader for the YouTube IFrame Player API. */

export const PlayerState = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

export interface YTPlayer {
  loadVideoById(opts: { videoId: string; startSeconds?: number }): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  stopVideo(): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(v: number): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  getVideoData(): { video_id: string };
  /** Modules such as "captions"; options are read/written per module. */
  loadModule(name: string): void;
  unloadModule(name: string): void;
  getOption(module: string, option: string): unknown;
  setOption(module: string, option: string, value: unknown): void;
  destroy(): void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayer }) => void;
        onStateChange?: (e: { data: number; target: YTPlayer }) => void;
        onError?: (e: { data: number; target: YTPlayer }) => void;
        /** Fired when a module (like captions) is loaded or unloaded. */
        onApiChange?: (e: { target: YTPlayer }) => void;
        /**
         * Fired when the browser refuses to start playback (autoplay,
         * loadVideoById or playVideo), e.g. with sound and no user gesture.
         */
        onAutoplayBlocked?: (e: { target: YTPlayer }) => void;
      };
    },
  ) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let loading: Promise<YTNamespace> | undefined;

export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  loading ??= new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
  return loading;
}

export interface CaptionLanguage {
  languageCode: string;
  languageName: string;
}

/**
 * Applies caption preferences to the player. Captions are a player "module":
 * unloading it hides them; loading it and picking a track shows them, and
 * YouTube can machine-translate any track into ~150 languages.
 */
export function applyCaptions(
  p: YTPlayer,
  prefs: { mode: "off" | "original" | "translated"; translateTo: string; fontSize: number },
  sourceLanguage: string,
) {
  if (prefs.mode === "off") {
    p.unloadModule("captions");
    return;
  }
  p.loadModule("captions");
  p.setOption("captions", "track", {
    languageCode: sourceLanguage,
    ...(prefs.mode === "translated" && prefs.translateTo !== sourceLanguage
      ? { translationLanguage: { languageCode: prefs.translateTo } }
      : {}),
  });
  p.setOption("captions", "fontSize", prefs.fontSize);
}

export function getTranslationLanguages(p: YTPlayer): CaptionLanguage[] {
  const list = p.getOption("captions", "translationLanguages");
  return Array.isArray(list) ? (list as CaptionLanguage[]) : [];
}
