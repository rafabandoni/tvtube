import { useCallback, useEffect, useRef, useState } from "react";
import { CHANNELS, clampVolume, getChannelByNumber, stepVolume, type ChannelConfig } from "@tvtube/core";
import { useSchedules } from "./lib/schedules";
import { TvPlayer, type Signal } from "./components/TvPlayer";
import { Static } from "./components/Static";
import { Interlude } from "./components/Interlude";
import { Overlay, type Panel } from "./components/Overlay";
import { SettingsPanel } from "./components/SettingsPanel";
import { ChannelsPanel } from "./components/ChannelsPanel";
import { Home } from "./components/Home";
import { useViewerSettings } from "./lib/settings";
import type { CaptionLanguage } from "./lib/youtube";

const INFO_MS = 4000;
/** Minimum vertical swipe (px) that changes channel on touch screens. */
const SWIPE_PX = 70;
/** Volume used when the sound is turned on while the volume is at 0. */
const UNMUTE_VOLUME = 50;

/** Channel named in the URL, or null for the start screen. */
function channelFromUrl(): ChannelConfig | null {
  // BASE_URL is "/" locally and "/tvtube/" on GitHub Pages.
  const slug = window.location.pathname.slice(import.meta.env.BASE_URL.length).replace(/^\/+|\/+$/g, "");
  return CHANNELS.find((c) => c.id === slug) ?? null;
}

export function App() {
  // The site opens on the start screen; a link to a channel goes straight to it.
  const [channel, setChannel] = useState(() => channelFromUrl() ?? CHANNELS[0]!);
  const [home, setHome] = useState(() => channelFromUrl() === null);
  const clockOffset = useRef(0);
  const clock = useCallback(() => Date.now() + clockOffset.current, []);
  const onClockOffset = useCallback((off: number) => (clockOffset.current = off), []);
  // Grades and catalogs are small static files: load every channel up front
  // so zapping and the channel list are instant.
  const { schedules, errors } = useSchedules(clock, onClockOffset);
  // On the start screen the player waits, stopped, with no schedule.
  const schedule = home ? null : (schedules.get(channel.id) ?? null);
  const error = errors.has(channel.id);

  const [now, setNow] = useState(clock);
  const [signal, setSignal] = useState<Signal>("tuning");
  // Browsers only autoplay muted; unmuting needs a tap or key press.
  const [muted, setMuted] = useState(true);
  const [infoUntil, setInfoUntil] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const [settings, updateSettings] = useViewerSettings();
  const [translationLanguages, setTranslationLanguages] = useState<CaptionLanguage[]>([]);
  const captionsOn = settings.captions.mode !== "off";
  const toggleCaptions = useCallback(
    () =>
      updateSettings((s) => ({
        ...s,
        captions: { ...s.captions, mode: s.captions.mode === "off" ? "original" : "off" },
      })),
    [updateSettings],
  );
  const onTranslationLanguages = useCallback(
    (langs: CaptionLanguage[]) => setTranslationLanguages((prev) => (prev.length ? prev : langs)),
    [],
  );

  useEffect(() => {
    document.title = home ? "TVTube" : `${channel.number} · ${channel.name} — TVTube`;
  }, [channel, home]);

  // Browser back/forward moves between the start screen and a channel.
  useEffect(() => {
    const onPop = () => {
      const c = channelFromUrl();
      if (c) setChannel(c);
      setHome(!c);
      setPanel(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(clock()), 1000);
    return () => window.clearInterval(id);
  }, [clock]);

  const np = schedule?.nowPlaying(now, 0);
  // End-of-day station break: known from the schedule, no need to wait for the player.
  const onBreak = !!np && !np.item.video;
  // No full lineup on screen: only the next title, in the last seconds of the current one.
  const comingUp = schedule?.comingUp(now);

  // Show the info bar for a few seconds whenever a new program starts.
  const currentStart = np?.item.start;
  useEffect(() => {
    if (currentStart !== undefined) setInfoUntil(Date.now() + INFO_MS + 2000);
  }, [currentStart]);

  const poke = useCallback(() => setInfoUntil(Date.now() + INFO_MS), []);

  const volume = settings.volume;
  // Turning the sound on at volume 0 would still be silent: bring it back up.
  const unmute = useCallback(() => {
    setMuted(false);
    updateSettings((s) => (s.volume > 0 ? s : { ...s, volume: UNMUTE_VOLUME }));
  }, [updateSettings]);
  // The browser refused to play with sound (the player is muted again).
  const onSoundBlocked = useCallback(() => setMuted(true), []);
  const toggleMute = useCallback(() => (muted || volume === 0 ? unmute() : setMuted(true)), [muted, volume, unmute]);
  // Moving the volume is a user gesture, so it may also turn the sound on.
  const changeVolume = useCallback(
    (v: number) => {
      updateSettings((s) => ({ ...s, volume: clampVolume(v) }));
      if (v > 0) setMuted(false);
    },
    [updateSettings],
  );
  const fullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }, []);
  const tune = useCallback((next: ChannelConfig) => {
    window.history.replaceState(null, "", `${import.meta.env.BASE_URL}${next.id}`);
    setChannel(next);
    setInfoUntil(Date.now() + INFO_MS);
  }, []);
  const zap = useCallback(
    (dir: 1 | -1) => {
      const i = CHANNELS.indexOf(channel);
      tune(CHANNELS[(i + dir + CHANNELS.length) % CHANNELS.length]!);
    },
    [channel, tune],
  );
  // Picking a channel on the start screen is a tap/click, so the sound can go on.
  const pick = useCallback(
    (next: ChannelConfig) => {
      window.history.pushState(null, "", `${import.meta.env.BASE_URL}${next.id}`);
      setChannel(next);
      setHome(false);
      setInfoUntil(Date.now() + INFO_MS);
      unmute();
    },
    [unmute],
  );
  const goHome = useCallback(() => {
    window.history.pushState(null, "", import.meta.env.BASE_URL);
    setPanel(null);
    setHome(true);
  }, []);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Keyboard works with TV remotes too (arrows, Enter, channel up/down).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (home) {
        // Start screen: number keys pick a channel; the rest is plain page navigation.
        const c = /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey ? getChannelByNumber(Number(e.key)) : undefined;
        if (c) pick(c);
        return;
      }
      poke();
      const k = e.key.toLowerCase();
      if (k === "m") toggleMute();
      // Like a TV remote: volume up while muted turns the sound back on.
      else if (k === "+" || k === "=") muted ? unmute() : changeVolume(stepVolume(volume, 1));
      else if (k === "-" || k === "_") updateSettings((s) => ({ ...s, volume: stepVolume(s.volume, -1) }));
      else if (k === "f") fullscreen();
      else if (k === "s") setPanel((o) => (o === "settings" ? null : "settings"));
      else if (k === "c") toggleCaptions();
      else if (k === "l") setPanel((o) => (o === "channels" ? null : "channels"));
      else if (/^[1-9]$/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const c = getChannelByNumber(Number(k));
        if (c) tune(c);
      }
      else if (k === "escape") setPanel(null);
      else if (panel === null && (k === "channelup" || k === "pageup" || k === "arrowup")) zap(1);
      else if (panel === null && (k === "channeldown" || k === "pagedown" || k === "arrowdown")) zap(-1);
      else if (muted && (k === "enter" || k === " ")) unmute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [poke, toggleMute, changeVolume, updateSettings, toggleCaptions, fullscreen, zap, tune, unmute, muted, volume, panel, home, pick]);

  // A YouTube ad is on screen: it must stay visible and its "skip" button
  // clickable, so no static and no info bar over it.
  const onAd = !!schedule && signal === "ad";
  // Even muted autoplay was refused: only a tap on the YouTube player itself
  // can start it, so it stays visible and clickable (see .is-blocked).
  const blocked = !!schedule && signal === "blocked";
  const infoVisible = !onAd && !blocked && (Date.now() < infoUntil || panel !== null);
  const staticLabel = error
    ? "Sem sinal"
    : !schedule
      ? "Sintonizando…"
      : signal === "off"
        ? "Sinal interrompido — já voltamos"
        : undefined;

  return (
    <div
      className={`tv ${infoVisible || home ? "" : "is-idle"} ${onAd ? "is-ad" : ""} ${blocked ? "is-blocked" : ""}`}
      onMouseMove={poke}
      onTouchStart={(e) => {
        poke();
        const t = e.touches[0];
        const onVideo = (e.target as HTMLElement).classList.contains("overlay");
        touchStart.current = t && onVideo && panel === null ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchEnd={(e) => {
        const start = touchStart.current;
        const t = e.changedTouches[0];
        touchStart.current = null;
        if (!start || !t) return;
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        // Swipe up = next channel, swipe down = previous, like a TV app.
        if (Math.abs(dy) > SWIPE_PX && Math.abs(dy) > Math.abs(dx) * 2) zap(dy < 0 ? 1 : -1);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains("overlay")) {
          if (muted) unmute();
          poke();
        }
      }}
    >
      <TvPlayer
        schedule={schedule}
        clock={clock}
        muted={muted}
        volume={volume}
        captions={settings.captions}
        language={channel.language}
        onSignal={setSignal}
        onSoundBlocked={onSoundBlocked}
        onTranslationLanguages={onTranslationLanguages}
      />
      {home ? (
        <Home schedules={schedules} errors={errors} now={now} onPick={pick} />
      ) : (
        <>
          <Static visible={!onBreak && !onAd && !blocked && (signal !== "on" || !schedule)} label={staticLabel} />
          {blocked && !onBreak && <div className="tap-hint">Toque no vídeo para ligar a TV</div>}
          <Interlude visible={onBreak} channel={channel} now={now} until={onBreak ? np.item.end : undefined} />
          <Overlay
            channel={channel}
            now={now}
            np={np}
            infoVisible={infoVisible}
            panel={panel}
            comingUp={onAd ? undefined : comingUp}
            channels={<ChannelsPanel current={channel} schedules={schedules} now={now} onTune={tune} />}
            onZap={zap}
            settings={
              <SettingsPanel
                settings={settings}
                sourceLanguageName={languageName(channel.language)}
                translationLanguages={translationLanguages}
                onChange={updateSettings}
              />
            }
            muted={muted}
            volume={volume}
            captionsOn={captionsOn}
            onUnmute={unmute}
            onToggleMute={toggleMute}
            onVolume={changeVolume}
            onToggleCaptions={toggleCaptions}
            onPanel={setPanel}
            onFullscreen={fullscreen}
            onHome={goHome}
          />
        </>
      )}
    </div>
  );
}

function languageName(code: string): string {
  const name = new Intl.DisplayNames(["pt-BR"], { type: "language" }).of(code) ?? code;
  return name.charAt(0).toUpperCase() + name.slice(1);
}
