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

/**
 * "break": the station break that closes the day (no video on air).
 * "ad": YouTube is (most likely) showing an ad; it must stay visible and
 * clickable, so no static on top of it.
 * "blocked": the browser refused to play even muted; only a tap on the
 * YouTube player itself can start it, so it must stay visible and clickable.
 */
export type Signal = "tuning" | "on" | "off" | "break" | "ad" | "blocked";

interface Props {
  /** Null while a channel's catalog is loading: the player waits on static. */
  schedule: ChannelSchedule | null;
  /** Current time in epoch ms, already corrected for clock error. */
  clock: () => number;
  muted: boolean;
  /** 0 to 100. */
  volume: number;
  captions: ViewerSettings["captions"];
  /** Spoken language of the channel, used as the caption source track. */
  language: string;
  onSignal: (s: Signal) => void;
  /** The browser refused to play with sound: the player went back to mute. */
  onSoundBlocked?: () => void;
  /** Languages YouTube can translate captions into, once known. */
  onTranslationLanguages?: (langs: CaptionLanguage[]) => void;
}

/** Max seconds the player may lag/lead the schedule before we seek. */
const MAX_DRIFT = 6;
const SEEK_COOLDOWN_MS = 10_000;
/**
 * The IFrame API has no ad events. While an ad runs, the player reports the
 * scheduled video as unstarted/buffering (or playing with a frozen clock), or
 * reports another video id. A stall longer than this is treated as an ad.
 */
const AD_GRACE_MS = 4_000;
/** Give up waiting for a "foreign" video (ad) after this long and reload. */
const AD_MAX_MS = 4 * 60_000;
/**
 * YouTube shows the title and channel over the first seconds of each video,
 * even with controls off. Keep the static on a bit longer to hide them.
 */
const REVEAL_DELAY_MS = 3_500;

/**
 * The "antenna": keeps a YouTube embed tuned to whatever the schedule says is
 * on air. Viewers can't pause or skip; if they fall behind, we seek back to
 * live, like real TV. One player lives for the whole visit; zapping only
 * swaps the schedule, which is much faster than recreating the embed.
 */
export function TvPlayer({ schedule, clock, muted, volume, captions, language, onSignal, onSoundBlocked, onTranslationLanguages }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const failedRef = useRef<string | null>(null);
  const lastSeekRef = useRef(0);
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;
  /** Runs one sync pass now; set once the player exists. */
  const syncRef = useRef<() => void>(() => {});
  const mutedRef = useRef(muted);
  const volumeRef = useRef(volume);
  const onSignalRef = useRef(onSignal);
  onSignalRef.current = onSignal;
  const onSoundBlockedRef = useRef(onSoundBlocked);
  onSoundBlockedRef.current = onSoundBlocked;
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
    /** Video id last passed to loadVideoById ("" after stopVideo). */
    let requestedId = "";
    /** When the player stopped making progress on the scheduled video (0: it isn't stalled). */
    let stallSince = 0;
    let lastTime = -1;
    let inAd = false;
    /** The browser refused to play even muted: wait for a tap on the player. */
    let blocked = false;
    /** Video already shown without static (its title overlay is gone by now). */
    let revealedId = "";
    let revealTimer: number | undefined;

    const cancelReveal = () => {
      window.clearTimeout(revealTimer);
      revealTimer = undefined;
    };

    /** Shows the scheduled video, a few seconds after it first starts playing. */
    const reveal = (p: YTPlayer) => {
      const id = p.getVideoData()?.video_id ?? "";
      // Anything else playing (an ad, presumably) stays under the static
      // until sync() recognizes it as an ad.
      if (!id || id !== requestedId) return;
      if (id === revealedId) return onSignalRef.current("on");
      if (revealTimer !== undefined) return;
      revealTimer = window.setTimeout(() => {
        revealTimer = undefined;
        const p = playerRef.current;
        if (!p || inAd || p.getPlayerState() !== PlayerState.PLAYING) return;
        if (p.getVideoData()?.video_id !== requestedId) return;
        revealedId = requestedId;
        onSignalRef.current("on");
      }, REVEAL_DELAY_MS);
    };

    const stop = (p: YTPlayer) => {
      p.stopVideo();
      requestedId = "";
      stallSince = 0;
      inAd = false;
      blocked = false;
      cancelReveal();
    };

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
        if (p && ready && p.getPlayerState() !== PlayerState.CUED) stop(p);
        return onSignalRef.current("tuning");
      }
      const np = schedule.nowPlaying(clock(), 0);
      if (!np) return onSignalRef.current("off");
      if (!np.item.video) {
        if (p && ready) {
          const state = p.getPlayerState();
          if (state !== PlayerState.CUED && state !== PlayerState.UNSTARTED && state !== PlayerState.ENDED) stop(p);
        }
        return onSignalRef.current("break");
      }
      const id = np.item.video.id;
      if (failedRef.current === id) return onSignalRef.current("off");
      if (!p || !ready) return;
      if (failedRef.current) failedRef.current = null;

      const now = Date.now();
      const playerId = p.getVideoData()?.video_id;
      // Reload when the schedule moved on, or when a foreign video (an ad,
      // presumably) has been on for far too long.
      if (requestedId !== id || (playerId !== id && stallSince && now - stallSince > AD_MAX_MS)) {
        onSignalRef.current("tuning");
        p.loadVideoById({ videoId: id, startSeconds: np.offset });
        requestedId = id;
        stallSince = 0;
        lastTime = -1;
        inAd = false;
        blocked = false;
        revealedId = "";
        cancelReveal();
        lastSeekRef.current = now;
        return;
      }

      const state = p.getPlayerState();
      if (blocked) {
        // Only a tap on the player can start it now; retrying would just be
        // refused again. Catch up with the schedule once it plays.
        if (state !== PlayerState.PLAYING) return onSignalRef.current("blocked");
        blocked = false;
      }
      const time = p.getCurrentTime();
      const stalled =
        playerId !== id ||
        state === PlayerState.UNSTARTED ||
        state === PlayerState.BUFFERING ||
        (state === PlayerState.PLAYING && time === lastTime) ||
        // Clicking an ad opens the advertiser and pauses it: still the ad.
        (state === PlayerState.PAUSED && inAd);
      lastTime = time;
      if (!stalled) stallSince = 0;
      else if (!stallSince) stallSince = now;

      inAd = stalled && now - stallSince > AD_GRACE_MS;
      if (inAd) {
        onSignalRef.current("ad");
        // Never seek or reload during an ad: YouTube must play it through
        // (or until the viewer skips it). We catch up with the schedule after.
        if (state === PlayerState.PAUSED || state === PlayerState.UNSTARTED || state === PlayerState.CUED) p.playVideo();
        return;
      }
      // Normally onStateChange reveals the video; this also covers the end of
      // an ad and any PLAYING event we missed.
      if (state === PlayerState.PLAYING && !stalled) reveal(p);

      if (state === PlayerState.PAUSED || state === PlayerState.CUED || state === PlayerState.UNSTARTED) {
        p.playVideo();
      }
      if (state === PlayerState.PLAYING && now - lastSeekRef.current > SEEK_COOLDOWN_MS) {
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
            e.target.setVolume(volumeRef.current);
            if (!mutedRef.current) e.target.unMute();
            sync();
          },
          onStateChange: (e) => {
            if (e.data === PlayerState.PLAYING) {
              // stopVideo() during the break can still report PLAYING once.
              if (!scheduleRef.current?.nowPlaying(clock(), 0)?.item.video) return;
              blocked = false;
              reveal(e.target);
              // YouTube turns captions back on per video (it does so for
              // muted autoplay), so re-apply the viewer's choice each time.
              const id = e.target.getVideoData()?.video_id ?? "";
              if (id !== lastPlayingId) {
                lastPlayingId = id;
                setCaptions(e.target);
              }
            }
            // Ads buffer and pause (a click opens the advertiser) too: don't
            // cover them with static. A paused video shows YouTube's controls;
            // sync() resumes it within a second.
            else if (
              e.data === PlayerState.BUFFERING || e.data === PlayerState.PAUSED ? !inAd && !blocked : e.data === PlayerState.ENDED
            ) {
              cancelReveal();
              onSignalRef.current("tuning");
            }
          },
          onAutoplayBlocked: (e) => {
            const p = e.target;
            if (!p.isMuted()) {
              // Browsers only autoplay muted: go back to mute and play, and
              // let the viewer turn the sound on with a tap.
              console.warn("YouTube: sound blocked, playing muted");
              mutedRef.current = true;
              p.mute();
              p.playVideo();
              onSoundBlockedRef.current?.();
              return;
            }
            // Even muted playback was refused (iOS Low Power Mode, browser
            // settings): show the player so a tap on it can start the video.
            console.warn("YouTube: autoplay blocked");
            blocked = true;
            stallSince = 0;
            inAd = false;
            cancelReveal();
            onSignalRef.current("blocked");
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
      cancelReveal();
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
    volumeRef.current = volume;
    const p = playerRef.current;
    if (!p || typeof p.unMute !== "function") return;
    p.setVolume(volume);
    if (muted) p.mute();
    else p.unMute();
  }, [muted, volume]);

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
