import { CHANNELS, slotTitle, type ChannelConfig, type ChannelSchedule } from "@tvtube/core";

interface Props {
  current: ChannelConfig;
  schedules: ReadonlyMap<string, ChannelSchedule>;
  now: number;
  onTune: (c: ChannelConfig) => void;
}

/** "What's on" list: every channel with the program it is airing now. */
export function ChannelsPanel({ current, schedules, now, onTune }: Props) {
  return (
    <ol className="channels">
      {CHANNELS.map((c) => {
        const item = schedules.get(c.id)?.itemAt(now);
        const progress = item ? (now - item.start) / (item.end - item.start) : 0;
        return (
          <li key={c.id}>
            <button
              className={c.id === current.id ? "is-current" : ""}
              aria-current={c.id === current.id}
              onClick={() => onTune(c)}
            >
              <span className="channel-number">{c.number}</span>
              <span className="channel-body">
                <span className="channel-name">{c.name}</span>
                <span className="channel-now">{item ? slotTitle(item) : "Sintonizando…"}</span>
                <span className="bar">
                  <span style={{ width: `${progress * 100}%` }} />
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
