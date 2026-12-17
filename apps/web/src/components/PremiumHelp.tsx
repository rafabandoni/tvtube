/**
 * How YouTube Premium subscribers watch without ads. The embedded player runs
 * on youtube.com and reads the viewer's own YouTube login (cookies), so there
 * is nothing to sign in to here; browsers that block cross-site cookies hide
 * that login from the player. We never handle the viewer's account.
 */
export function PremiumHelp() {
  return (
    <details className="premium-help">
      <summary>Assinante YouTube Premium? Assista sem anúncios</summary>
      <div className="premium-help-body">
        <p>
          O player do TVTube é o do próprio YouTube, então ele reconhece a sua conta. O TVTube não pede nem guarda
          seu login.
        </p>
        <ol>
          <li>
            Neste mesmo navegador, entre em <strong>youtube.com</strong> com a sua conta Premium.
          </li>
          <li>Volte ao TVTube e recarregue a página.</li>
        </ol>
        <p>Continua aparecendo anúncio? O navegador pode estar escondendo o seu login do player:</p>
        <ul>
          <li>
            <strong>Chrome, Edge e Opera:</strong> na barra de endereço do TVTube, clique no ícone de cookies (ou no
            olho cortado) e permita cookies de terceiros para este site.
          </li>
          <li>
            <strong>Firefox:</strong> clique no escudo na barra de endereço e desligue a Proteção Aprimorada contra
            Rastreamento para este site.
          </li>
          <li>
            <strong>Safari (Mac, iPhone e iPad):</strong> desative “Impedir rastreamento entre sites” (no Mac: Safari ›
            Ajustes › Privacidade; no iPhone e iPad: Ajustes › Apps › Safari). Isso vale para todos os sites.
          </li>
          <li>
            <strong>Brave:</strong> clique no leão na barra de endereço e permita os cookies (ou desligue o Shields)
            para este site.
          </li>
          <li>
            <strong>Janela anônima/privada:</strong> não funciona; use uma janela normal.
          </li>
        </ul>
      </div>
    </details>
  );
}
