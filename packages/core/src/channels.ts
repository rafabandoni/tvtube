import type { ChannelConfig } from "./types.ts";

export const CHANNELS: ChannelConfig[] = [
  {
    id: "manual-do-mundo",
    name: "Manual do Mundo",
    number: 1,
    youtubeHandle: "@manualdomundo",
    language: "pt",
    halfLifeDays: 365,
    minWeight: 0.06,
    minDuration: 60,
    maxDuration: 2 * 60 * 60,
  },
];

export function getChannel(id: string): ChannelConfig | undefined {
  return CHANNELS.find((c) => c.id === id);
}
