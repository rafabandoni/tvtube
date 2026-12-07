import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CHANNELS, ChannelSchedule, type ChannelConfig } from "@tvtube/core";
import { loadCatalog } from "./lib/catalog";
import { TvPlayer, type Signal } from "./components/TvPlayer";
import { Static } from "./components/Static";
import { Overlay } from "./components/Overlay";

const INFO_MS = 4000;

function channelFromUrl(): ChannelConfig {
  // BASE_URL is "/" locally and "/tvtube/" on GitHub Pages.
  const slug = window.location.pathname.slice(import.meta.env.BASE_URL.length).replace(/^\/+|\/+$/g, "");
  return CHANNELS.find((c) => c.id === slug) ?? CHANNELS[0]!;
}

export function App() {
  const [channel, setChannel] = useState(channelFromUrl);
  const [schedule, setSchedule] = useState<ChannelSchedule | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clockOffset = useRef(0);
  const clock = useCallback(() => Date.now() + clockOffset.current, []);

  const [now, setNow] = useState(clock);
  const [signal, setSignal] = useState<Signal>("tuning");
  // Browsers only autoplay muted; unmuting needs a tap or key press.
  const [muted, setMuted] = useState(true);
  const [infoUntil, setInfoUntil] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    setSchedule(null);
    setError(null);
    loadCatalog(channel.id)
      .then(({ catalog, clockOffset: off }) => {
        if (!alive) return;
        clockOffset.current = off;
        setSchedule(new ChannelSchedule(channel, catalog.videos));
      })
      .catch((e: Error) => alive && setError(e.message));
    document.title = `${channel.number} · ${channel.name} — TVTube`;
    return () => {
      alive = false;
    };
  }, [channel]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(clock()), 1000);
    return () => window.clearInterval(id);
  }, [clock]);

  const np = schedule?.nowPlaying(now, 3);
  const guide = useMemo(() => schedule?.upNext(now, 20) ?? [], [schedule, np?.item.start]);

  // Show the info bar for a few seconds whenever a new program starts.
  const currentStart = np?.item.start;
  useEffect(() => {
    if (currentStart !== undefined) setInfoUntil(Date.now() + INFO_MS + 2000);
  }, [currentStart]);

  const poke = useCallback(() => setInfoUntil(Date.now() + INFO_MS), []);

  const unmute = useCallback(() => setMuted(false), []);
  const toggleMute = useCallback(() => setMuted((m) => !m), []);
  const fullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }, []);
  const zap = useCallback((dir: 1 | -1) => {
    setChannel((c) => {
      const i = CHANNELS.indexOf(c);
      const next = CHANNELS[(i + dir + CHANNELS.length) % CHANNELS.length]!;
      window.history.replaceState(null, "", `${import.meta.env.BASE_URL}${next.id}`);
      return next;
    });
  }, []);

  // Keyboard works with TV remotes too (arrows, Enter, channel up/down).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      poke();
      const k = e.key.toLowerCase();
      if (k === "m") toggleMute();
      else if (k === "f") fullscreen();
      else if (k === "g") setGuideOpen((o) => !o);
      else if (k === "escape") setGuideOpen(false);
      else if (k === "channelup" || k === "pageup" || k === "arrowup") zap(1);
      else if (k === "channeldown" || k === "pagedown" || k === "arrowdown") zap(-1);
      else if (muted && (k === "enter" || k === " ")) unmute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [poke, toggleMute, fullscreen, zap, unmute, muted]);

  const infoVisible = Date.now() < infoUntil || guideOpen;
  const staticLabel = error
    ? "Sem sinal"
    : !schedule
      ? "Sintonizando…"
      : signal === "off"
        ? "Sinal interrompido — já voltamos"
        : undefined;

  return (
    <div
      className={`tv ${infoVisible ? "" : "is-idle"}`}
      onMouseMove={poke}
      onTouchStart={poke}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains("overlay")) {
          if (muted) unmute();
          poke();
        }
      }}
    >
      {schedule && <TvPlayer schedule={schedule} clock={clock} muted={muted} onSignal={setSignal} />}
      <Static visible={signal !== "on" || !schedule} label={staticLabel} />
      <Overlay
        channel={channel}
        now={now}
        np={np}
        infoVisible={infoVisible}
        guideOpen={guideOpen}
        guide={guide}
        muted={muted}
        onUnmute={unmute}
        onToggleMute={toggleMute}
        onToggleGuide={() => setGuideOpen((o) => !o)}
        onFullscreen={fullscreen}
      />
    </div>
  );
}
