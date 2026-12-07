import type { ChannelConfig } from "@tvtube/core";
import { formatClock, formatDuration } from "../lib/format";

interface Props {
  visible: boolean;
  channel: ChannelConfig;
  now: number;
  /** When the break ends (the next program starts), epoch ms. */
  until: number | undefined;
}

/**
 * Station break shown in the last minutes of the day that no video fits into:
 * classic color bars with a countdown to the next program.
 */
export function Interlude({ visible, channel, now, until }: Props) {
  return (
    <div className={`interlude ${visible ? "is-visible" : ""}`} aria-hidden={!visible}>
      <div className="interlude-bars" />
      {until !== undefined && (
        <div className="interlude-card">
          <div className="interlude-channel">
            {channel.number} · {channel.name}
          </div>
          <div className="interlude-title">Intervalo</div>
          <div className="interlude-meta">
            A programação continua às {formatClock(until)} · em {formatDuration((until - now) / 1000)}
          </div>
        </div>
      )}
    </div>
  );
}
