import { CHANNELS, slotTitle, type ChannelConfig, type ChannelSchedule } from "@tvtube/core";
import { PremiumHelp } from "./PremiumHelp";

interface Props {
  schedules: ReadonlyMap<string, ChannelSchedule>;
  errors: ReadonlySet<string>;
  now: number;
  onPick: (c: ChannelConfig) => void;
}

/**
 * Start screen: the channels on air and a short "how it works". Picking a
 * channel is a user gesture, so the TV can start with sound right away.
 * Only what is on now is shown, never what comes next (no lineup on screen).
 */
export function Home({ schedules, errors, now, onPick }: Props) {
  return (
    <main className="home">
      <div className="home-inner">
        <header className="home-header">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={56} height={56} />
          <div>
            <h1>TVTube</h1>
            <p>TV aberta feita de vídeos do YouTube. Escolha um canal e assista.</p>
          </div>
        </header>

        <section aria-labelledby="home-channels">
          <h2 id="home-channels">Canais no ar</h2>
          <ol className="home-channels">
            {CHANNELS.map((c, i) => {
              const item = schedules.get(c.id)?.itemAt(now);
              const progress = item ? (now - item.start) / (item.end - item.start) : 0;
              const status = item ? slotTitle(item) : errors.has(c.id) ? "Sem sinal" : "Sintonizando…";
              return (
                <li key={c.id}>
                  <button onClick={() => onPick(c)} autoFocus={i === 0}>
                    <span className="channel-number">{c.number}</span>
                    <span className="channel-body">
                      <span className="channel-name">
                        {c.name}
                        <span className="live">
                          <i /> AO VIVO
                        </span>
                      </span>
                      <span className="channel-now">{status}</span>
                      <span className="bar">
                        <span style={{ width: `${progress * 100}%` }} />
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="home-about" aria-labelledby="home-about">
          <h2 id="home-about">Como funciona</h2>
          <p className="home-youtube">
            <strong>Nenhum vídeo fica no TVTube.</strong> Tudo é exibido pelo player oficial do YouTube (incorporado),
            direto dos canais dos criadores, com os anúncios do próprio YouTube. Quer ver um vídeo do começo? Use
            “ver no YouTube” durante a exibição.
          </p>
          <ul>
            <li>
              <strong>Ao vivo, 24 horas.</strong> Como na TV aberta, todo mundo que liga num canal vê o mesmo vídeo, no
              mesmo segundo. Não dá para pausar nem pular.
            </li>
            <li>
              <strong>Programação surpresa.</strong> Os vídeos de cada canal passam em ordem aleatória, com prioridade
              para os mais novos.
            </li>
            <li>
              <strong>Troque de canal</strong> com as setas ↑ ↓ ou os números do teclado, ou deslizando o dedo para cima
              e para baixo no celular.
            </li>
          </ul>
          <PremiumHelp />
        </section>
      </div>
    </main>
  );
}
