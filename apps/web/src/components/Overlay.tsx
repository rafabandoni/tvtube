import type { CSSProperties, ReactNode } from "react";
import { slotTitle, type ChannelConfig, type NowPlaying } from "@tvtube/core";
import { formatClock, formatDuration } from "../lib/format";

export type Panel = "guide" | "settings" | "channels" | null;

interface Props {
  channel: ChannelConfig;
  now: number;
  np: NowPlaying | undefined;
  infoVisible: boolean;
  panel: Panel;
  guide: NowPlaying["upNext"];
  /** Content of the settings panel. */
  settings: ReactNode;
  /** Content of the channel list panel. */
  channels: ReactNode;
  onZap: (dir: 1 | -1) => void;
  muted: boolean;
  captionsOn: boolean;
  onUnmute: () => void;
  onToggleMute: () => void;
  /** 0 to 100. */
  volume: number;
  onVolume: (v: number) => void;
  onToggleCaptions: () => void;
  onPanel: (p: Panel) => void;
  onFullscreen: () => void;
}

export function Overlay(p: Props) {
  const { channel, np, now } = p;
  const item = np?.item;
  const progress = item ? Math.min(1, (now - item.start) / (item.end - item.start)) : 0;

  return (
    <div className="overlay">
      <button className="bug" onClick={() => p.onPanel(p.panel === "channels" ? null : "channels")} title="Canais (L)">
        <span className="bug-number">{channel.number}</span>
        <span className="bug-name">{channel.name}</span>
        <span className="live">
          <i /> AO VIVO
        </span>
      </button>

      {p.muted && (
        <button className="unmute" onClick={p.onUnmute}>
          <SpeakerIcon muted /> Toque para ativar o som
        </button>
      )}

      <div className={`infobar ${p.infoVisible ? "is-visible" : ""}`}>
        {item && (
          <div className="now">
            <div className="now-label">Agora</div>
            <div className="now-title">{slotTitle(item)}</div>
            <div className="now-progress">
              <span>{formatClock(item.start)}</span>
              <div className="bar">
                <div style={{ width: `${progress * 100}%` }} />
              </div>
              <span>{formatClock(item.end)}</span>
            </div>
            <div className="now-meta">
              termina em {formatDuration((item.end - now) / 1000)}
              {item.video && (
                <>
                  {" · "}
                  <a href={`https://www.youtube.com/watch?v=${item.video.id}`} target="_blank" rel="noreferrer">
                    ver no YouTube
                  </a>
                </>
              )}
            </div>
          </div>
        )}
        {np && np.upNext.length > 0 && (
          <div className="next">
            <div className="now-label">A seguir</div>
            <ol>
              {np.upNext.slice(0, 3).map((n) => (
                <li key={n.start}>
                  <time>{formatClock(n.start)}</time> {slotTitle(n)}
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="controls">
          <div className="zap" role="group" aria-label="Trocar de canal">
            <button onClick={() => p.onZap(1)} title="Próximo canal (↑)" aria-label="Próximo canal">
              <ChevronIcon up />
            </button>
            <button onClick={() => p.onPanel(p.panel === "channels" ? null : "channels")} title="Canais (L)" className="zap-number">
              {channel.number}
            </button>
            <button onClick={() => p.onZap(-1)} title="Canal anterior (↓)" aria-label="Canal anterior">
              <ChevronIcon />
            </button>
          </div>
          <div className="volume" role="group" aria-label="Volume">
            <button onClick={p.onToggleMute} title={p.muted ? "Ativar som (M)" : "Desativar som (M)"}>
              <SpeakerIcon muted={p.muted || p.volume === 0} />
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={p.muted ? 0 : p.volume}
              onChange={(e) => p.onVolume(Number(e.target.value))}
              // Arrows here move the slider; don't let them also change channel.
              onKeyDown={(e) => e.key.startsWith("Arrow") || e.key.startsWith("Page") ? e.stopPropagation() : undefined}
              title="Volume (+ / −)"
              aria-label="Volume"
              aria-valuetext={p.muted ? "Sem som" : `${p.volume}%`}
              style={{ "--level": `${p.muted ? 0 : p.volume}%` } as CSSProperties}
            />
          </div>
          <button onClick={p.onToggleCaptions} title="Legendas (C)" aria-pressed={p.captionsOn}>
            <CaptionsIcon on={p.captionsOn} />
          </button>
          <button onClick={() => p.onPanel(p.panel === "guide" ? null : "guide")} title="Programação (G)">
            <GuideIcon />
          </button>
          <button onClick={() => p.onPanel(p.panel === "settings" ? null : "settings")} title="Configurações (S)">
            <GearIcon />
          </button>
          <button className="fullscreen" onClick={p.onFullscreen} title="Tela cheia (F)">
            <FullscreenIcon />
          </button>
        </div>
      </div>

      <aside className={`panel ${p.panel === "channels" ? "is-open" : ""}`} aria-hidden={p.panel !== "channels"}>
        <header>
          <h2>Canais</h2>
          <button onClick={() => p.onPanel(null)} aria-label="Fechar">
            ✕
          </button>
        </header>
        {p.channels}
      </aside>

      <aside className={`panel ${p.panel === "settings" ? "is-open" : ""}`} aria-hidden={p.panel !== "settings"}>
        <header>
          <h2>Configurações</h2>
          <button onClick={() => p.onPanel(null)} aria-label="Fechar">
            ✕
          </button>
        </header>
        {p.settings}
      </aside>

      <aside className={`panel guide ${p.panel === "guide" ? "is-open" : ""}`} aria-hidden={p.panel !== "guide"}>
        <header>
          <h2>Programação</h2>
          <button onClick={() => p.onPanel(null)} aria-label="Fechar">
            ✕
          </button>
        </header>
        <ol>
          {item && (
            <li className="is-now">
              <time>{formatClock(item.start)}</time>
              <span>{slotTitle(item)}</span>
            </li>
          )}
          {p.guide.map((n) => (
            <li key={n.start}>
              <time>{formatClock(n.start)}</time>
              <span>{slotTitle(n)}</span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
      {muted ? (
        <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
}

function ChevronIcon({ up = false }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path d={up ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CaptionsIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2.5" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" />
      <path
        d="M10.5 10.2a2.2 2.2 0 100 3.6M17 10.2a2.2 2.2 0 100 3.6"
        fill="none"
        stroke={on ? "#111" : "currentColor"}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function GuideIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function FullscreenIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
