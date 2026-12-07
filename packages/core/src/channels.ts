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
  {
    id: "mundo-sem-fim",
    name: "Mundo Sem Fim",
    number: 2,
    youtubeHandle: "@MundoSemFim",
    language: "pt",
    halfLifeDays: 365,
    minWeight: 0.06,
    minDuration: 60,
    maxDuration: 2 * 60 * 60,
  },
  {
    id: "jovem-nerd",
    name: "Jovem Nerd",
    number: 3,
    youtubeHandle: "@JovemNerd",
    language: "pt",
    halfLifeDays: 365,
    minWeight: 0.06,
    minDuration: 60,
    // NerdCast and NerdPlayer episodes often run 2–3 hours.
    maxDuration: 4 * 60 * 60,
  },
];

export function getChannel(id: string): ChannelConfig | undefined {
  return CHANNELS.find((c) => c.id === id);
}

export function getChannelByNumber(n: number): ChannelConfig | undefined {
  return CHANNELS.find((c) => c.number === n);
}
