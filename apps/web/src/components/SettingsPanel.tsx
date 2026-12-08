import { CAPTION_SIZES, COMMON_LANGUAGES, type CaptionMode, type ViewerSettings } from "@tvtube/core";
import type { CaptionLanguage } from "../lib/youtube";
import { PremiumHelp } from "./PremiumHelp";

interface Props {
  settings: ViewerSettings;
  /** Name of the channel's spoken language, e.g. "Português". */
  sourceLanguageName: string;
  /** From the player; empty until YouTube has loaded captions once. */
  translationLanguages: CaptionLanguage[];
  onChange: (fn: (s: ViewerSettings) => ViewerSettings) => void;
}

const MODES: { value: CaptionMode; label: string }[] = [
  { value: "off", label: "Desligadas" },
  { value: "original", label: "Original" },
  { value: "translated", label: "Traduzidas" },
];

export function SettingsPanel({ settings, sourceLanguageName, translationLanguages, onChange }: Props) {
  const c = settings.captions;
  const setCaptions = (patch: Partial<ViewerSettings["captions"]>) =>
    onChange((s) => ({ ...s, captions: { ...s.captions, ...patch } }));

  const common = new Set<string>(COMMON_LANGUAGES.map((l) => l.code));
  const others = translationLanguages
    .filter((l) => !common.has(l.languageCode))
    .sort((a, b) => a.languageName.localeCompare(b.languageName, "pt-BR"));

  return (
    <div className="settings">
      <section>
        <h3>Legendas</h3>
        <p className="hint">Geradas automaticamente pelo YouTube; podem ter erros.</p>
        <div className="segmented" role="radiogroup" aria-label="Legendas">
          {MODES.map((m) => (
            <button
              key={m.value}
              role="radio"
              aria-checked={c.mode === m.value}
              className={c.mode === m.value ? "is-active" : ""}
              onClick={() => setCaptions({ mode: m.value })}
            >
              {m.label}
            </button>
          ))}
        </div>
        {c.mode === "original" && <p className="hint">Em {sourceLanguageName}, o idioma do canal.</p>}
      </section>

      {c.mode === "translated" && (
        <section>
          <h3>Traduzir para</h3>
          <select value={c.translateTo} onChange={(e) => setCaptions({ translateTo: e.target.value })}>
            <optgroup label="Mais usados">
              {COMMON_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </optgroup>
            {others.length > 0 && (
              <optgroup label="Outros idiomas">
                {others.map((l) => (
                  <option key={l.languageCode} value={l.languageCode}>
                    {l.languageName}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <p className="hint">Tradução automática do YouTube.</p>
        </section>
      )}

      {c.mode !== "off" && (
        <section>
          <h3>Tamanho da legenda</h3>
          <div className="segmented sizes" role="radiogroup" aria-label="Tamanho da legenda">
            {CAPTION_SIZES.map((s) => (
              <button
                key={s.value}
                role="radio"
                aria-checked={c.fontSize === s.value}
                aria-label={s.label}
                title={s.label}
                className={c.fontSize === s.value ? "is-active" : ""}
                style={{ fontSize: `${13 + (s.value + 1) * 2.5}px` }}
                onClick={() => setCaptions({ fontSize: s.value })}
              >
                A
              </button>
            ))}
          </div>
        </section>
      )}

      <PremiumHelp />

      <p className="hint shortcuts">
        Atalhos: <kbd>M</kbd> som · <kbd>+</kbd>/<kbd>−</kbd> volume · <kbd>C</kbd> legendas · <kbd>S</kbd> esta tela · <kbd>L</kbd> canais · <kbd>1</kbd>–<kbd>9</kbd> ou{" "}
        <kbd>↑</kbd>/<kbd>↓</kbd> trocar de canal
      </p>
    </div>
  );
}
