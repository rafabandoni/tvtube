import type { ChannelConfig, NowPlaying } from "@tvtube/core";
import { formatClock, formatDuration } from "../lib/format";

interface Props {
  channel: ChannelConfig;
  now: number;
  np: NowPlaying | undefined;
  infoVisible: boolean;
  guideOpen: boolean;
  guide: NowPlaying["upNext"];
  muted: boolean;
  onUnmute: () => void;
  onToggleMute: () => void;
  onToggleGuide: () => void;
  onFullscreen: () => void;
}

export function Overlay(p: Props) {
  const { channel, np, now } = p;
  const item = np?.item;
  const progress = item ? Math.min(1, (now - item.start) / (item.end - item.start)) : 0;

  return (
    <div className="overlay">
      <div className="bug">
        <span className="bug-number">{channel.number}</span>
        <span className="bug-name">{channel.name}</span>
        <span className="live">
          <i /> AO VIVO
        </span>
      </div>

      {p.muted && (
        <button className="unmute" onClick={p.onUnmute}>
          <SpeakerIcon muted /> Toque para ativar o som
        </button>
      )}

      <div className={`infobar ${p.infoVisible ? "is-visible" : ""}`}>
        {item && (
          <div className="now">
            <div className="now-label">Agora</div>
            <div className="now-title">{item.video.title}</div>
            <div className="now-progress">
              <span>{formatClock(item.start)}</span>
              <div className="bar">
                <div style={{ width: `${progress * 100}%` }} />
              </div>
              <span>{formatClock(item.end)}</span>
            </div>
            <div className="now-meta">
              termina em {formatDuration((item.end - now) / 1000)} ·{" "}
              <a href={`https://www.youtube.com/watch?v=${item.video.id}`} target="_blank" rel="noreferrer">
                ver no YouTube
              </a>
            </div>
          </div>
        )}
        {np && np.upNext.length > 0 && (
          <div className="next">
            <div className="now-label">A seguir</div>
            <ol>
              {np.upNext.slice(0, 3).map((n) => (
                <li key={n.start}>
                  <time>{formatClock(n.start)}</time> {n.video.title}
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="controls">
          <button onClick={p.onToggleMute} title="Som (M)">
            <SpeakerIcon muted={p.muted} />
          </button>
          <button onClick={p.onToggleGuide} title="Programação (G)">
            <GuideIcon />
          </button>
          <button onClick={p.onFullscreen} title="Tela cheia (F)">
            <FullscreenIcon />
          </button>
        </div>
      </div>

      <aside className={`guide ${p.guideOpen ? "is-open" : ""}`} aria-hidden={!p.guideOpen}>
        <header>
          <h2>Programação</h2>
          <button onClick={p.onToggleGuide} aria-label="Fechar">
            ✕
          </button>
        </header>
        <ol>
          {item && (
            <li className="is-now">
              <time>{formatClock(item.start)}</time>
              <span>{item.video.title}</span>
            </li>
          )}
          {p.guide.map((n) => (
            <li key={n.start}>
              <time>{formatClock(n.start)}</time>
              <span>{n.video.title}</span>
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
