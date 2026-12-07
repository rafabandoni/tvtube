import { useEffect, useRef } from "react";
import type { ChannelSchedule } from "@tvtube/core";
import { PlayerState, loadYouTubeApi, type YTPlayer } from "../lib/youtube";

export type Signal = "tuning" | "on" | "off";

interface Props {
  schedule: ChannelSchedule;
  /** Current time in epoch ms, already corrected for clock error. */
  clock: () => number;
  muted: boolean;
  onSignal: (s: Signal) => void;
}

/** Max seconds the player may lag/lead the schedule before we seek. */
const MAX_DRIFT = 6;
const SEEK_COOLDOWN_MS = 10_000;

/**
 * The "antenna": keeps a YouTube embed tuned to whatever the schedule says is
 * on air. Viewers can't pause or skip; if they fall behind, we seek back to
 * live, like real TV.
 */
export function TvPlayer({ schedule, clock, muted, onSignal }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const failedRef = useRef<string | null>(null);
  const lastSeekRef = useRef(0);
  const mutedRef = useRef(muted);
  const onSignalRef = useRef(onSignal);
  onSignalRef.current = onSignal;

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let ready = false;

    const sync = () => {
      const p = playerRef.current;
      const np = schedule.nowPlaying(clock(), 0);
      if (!np) return onSignalRef.current("off");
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
            if (import.meta.env.DEV) Object.assign(window, { __tv: { player: e.target, schedule, clock } });
            if (!mutedRef.current) e.target.unMute();
            sync();
          },
          onStateChange: (e) => {
            if (e.data === PlayerState.PLAYING) onSignalRef.current("on");
            else if (e.data === PlayerState.BUFFERING || e.data === PlayerState.ENDED) onSignalRef.current("tuning");
          },
          onError: (e) => {
            // 2: bad id, 5: html5 error, 100: removed/private, 101/150: embed blocked.
            failedRef.current = schedule.nowPlaying(clock(), 0)?.item.video.id ?? null;
            console.warn("YouTube error", e.data, failedRef.current);
            onSignalRef.current("off");
          },
        },
      });
      timer = window.setInterval(sync, 1000);
    });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      playerRef.current?.destroy();
      playerRef.current = null;
      if (hostRef.current) hostRef.current.innerHTML = "";
    };
  }, [schedule, clock]);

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

  return <div className="player" ref={hostRef} />;
}
