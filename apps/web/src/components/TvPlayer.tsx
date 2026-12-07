import { useEffect, useRef } from "react";
import type { ChannelSchedule, ViewerSettings } from "@tvtube/core";
import {
  PlayerState,
  applyCaptions,
  getTranslationLanguages,
  loadYouTubeApi,
  type CaptionLanguage,
  type YTPlayer,
} from "../lib/youtube";

/** "break": the station break that closes the day (no video on air). */
export type Signal = "tuning" | "on" | "off" | "break";

interface Props {
  /** Null while a channel's catalog is loading: the player waits on static. */
  schedule: ChannelSchedule | null;
  /** Current time in epoch ms, already corrected for clock error. */
  clock: () => number;
  muted: boolean;
  captions: ViewerSettings["captions"];
  /** Spoken language of the channel, used as the caption source track. */
  language: string;
  onSignal: (s: Signal) => void;
  /** Languages YouTube can translate captions into, once known. */
  onTranslationLanguages?: (langs: CaptionLanguage[]) => void;
}

/** Max seconds the player may lag/lead the schedule before we seek. */
const MAX_DRIFT = 6;
const SEEK_COOLDOWN_MS = 10_000;

/**
 * The "antenna": keeps a YouTube embed tuned to whatever the schedule says is
 * on air. Viewers can't pause or skip; if they fall behind, we seek back to
 * live, like real TV. One player lives for the whole visit; zapping only
 * swaps the schedule, which is much faster than recreating the embed.
 */
export function TvPlayer({ schedule, clock, muted, captions, language, onSignal, onTranslationLanguages }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const failedRef = useRef<string | null>(null);
  const lastSeekRef = useRef(0);
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;
  /** Runs one sync pass now; set once the player exists. */
  const syncRef = useRef<() => void>(() => {});
  const mutedRef = useRef(muted);
  const onSignalRef = useRef(onSignal);
  onSignalRef.current = onSignal;
  const onLangsRef = useRef(onTranslationLanguages);
  onLangsRef.current = onTranslationLanguages;
  const captionsRef = useRef({ prefs: captions, language });
  captionsRef.current = { prefs: captions, language };
  /** Video id + prefs last applied from onApiChange; stops apply/apiChange loops. */
  const captionsKeyRef = useRef("");

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let ready = false;
    let lastPlayingId = "";

    const setCaptions = (p: YTPlayer) => {
      const { prefs, language: lang } = captionsRef.current;
      try {
        applyCaptions(p, prefs, lang);
      } catch (err) {
        console.warn("captions", err);
      }
    };

    const sync = () => {
      const p = playerRef.current;
      const schedule = scheduleRef.current;
      if (!schedule) {
        if (p && ready && p.getPlayerState() !== PlayerState.CUED) p.stopVideo();
        return onSignalRef.current("tuning");
      }
      const np = schedule.nowPlaying(clock(), 0);
      if (!np) return onSignalRef.current("off");
      if (!np.item.video) {
        if (p && ready) {
          const state = p.getPlayerState();
          if (state !== PlayerState.CUED && state !== PlayerState.UNSTARTED && state !== PlayerState.ENDED) p.stopVideo();
        }
        return onSignalRef.current("break");
      }
      const id = np.item.video.id;
      if (failedRef.current === id) return onSignalRef.current("off");
      if (!p || !ready) return;
      if (failedRef.current) failedRef.current = null;

      if (p.getVideoData()?.video_id !== id) {
        onSignalRef.current("tuning");
        p.loadVideoById({ videoId: id, startSeconds: np.offset });
        lastSeekRef.current = Date.now();
        return;
      }
      const state = p.getPlayerState();
      if (state === PlayerState.PAUSED || state === PlayerState.CUED || state === PlayerState.UNSTARTED) {
        p.playVideo();
      }
      if (state === PlayerState.PLAYING && Date.now() - lastSeekRef.current > SEEK_COOLDOWN_MS) {
        if (Math.abs(p.getCurrentTime() - np.offset) > MAX_DRIFT) {
          p.seekTo(np.offset + 1, true);
          lastSeekRef.current = Date.now();
        }
      }
    };

    syncRef.current = sync;

    loadYouTubeApi().then((YT) => {
      if (cancelled || !hostRef.current) return;
      const el = document.createElement("div");
      hostRef.current.appendChild(el);
      playerRef.current = new YT.Player(el, {
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 1,
          mute: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          playsinline: 1,
          iv_load_policy: 3,
          cc_load_policy: 0,
          hl: "pt-BR",
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            ready = true;
            if (import.meta.env.DEV) Object.assign(window, {
                __tv: { player: e.target, clock, get schedule() { return scheduleRef.current; } },
              });
            if (!mutedRef.current) e.target.unMute();
            sync();
          },
          onStateChange: (e) => {
            if (e.data === PlayerState.PLAYING) {
              // stopVideo() during the break can still report PLAYING once.
              if (!scheduleRef.current?.nowPlaying(clock(), 0)?.item.video) return;
              onSignalRef.current("on");
              // YouTube turns captions back on per video (it does so for
              // muted autoplay), so re-apply the viewer's choice each time.
              const id = e.target.getVideoData()?.video_id ?? "";
              if (id !== lastPlayingId) {
                lastPlayingId = id;
                setCaptions(e.target);
              }
            }
            else if (e.data === PlayerState.BUFFERING || e.data === PlayerState.ENDED) onSignalRef.current("tuning");
          },
          onApiChange: (e) => {
            const id = e.target.getVideoData()?.video_id ?? "";
            const key = `${id}|${JSON.stringify(captionsRef.current.prefs)}`;
            const langs = getTranslationLanguages(e.target);
            if (langs.length) onLangsRef.current?.(langs);
            if (key === captionsKeyRef.current) return;
            captionsKeyRef.current = key;
            setCaptions(e.target);
          },
          onError: (e) => {
            // 2: bad id, 5: html5 error, 100: removed/private, 101/150: embed blocked.
            failedRef.current = scheduleRef.current?.nowPlaying(clock(), 0)?.item.video?.id ?? null;
            console.warn("YouTube error", e.data, failedRef.current);
            onSignalRef.current("off");
          },
        },
      });
      timer = window.setInterval(sync, 1000);
    });

    return () => {
      cancelled = true;
      syncRef.current = () => {};
      window.clearInterval(timer);
      playerRef.current?.destroy();
      playerRef.current = null;
      if (hostRef.current) hostRef.current.innerHTML = "";
    };
  }, [clock]);

  // Zapping: retune right away instead of waiting for the next tick.
  useEffect(() => {
    failedRef.current = null;
    syncRef.current();
  }, [schedule]);

  useEffect(() => {
    mutedRef.current = muted;
    const p = playerRef.current;
    if (!p || typeof p.unMute !== "function") return;
    if (muted) p.mute();
    else {
      p.unMute();
      p.setVolume(100);
    }
  }, [muted]);

  useEffect(() => {
    const p = playerRef.current;
    if (!p || typeof p.loadModule !== "function") return;
    try {
      applyCaptions(p, captions, language);
    } catch (err) {
      console.warn("captions", err);
    }
  }, [captions, language]);

  return <div className="player" ref={hostRef} />;
}
