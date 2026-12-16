/**
 * Login central (OIDC, Keycloak do homelab)
 *
 * O backend é o client OIDC: ele leva a pessoa ao provedor, troca o code e
 * devolve um ticket de uso único em `/login?oidc_ticket=...`. O app troca o
 * ticket pela sessão em `POST /auth/oidc/exchange`, mostrando o `binding`
 * que só este navegador conhece: um ticket aberto por outro site (o deep link
 * `stoat://` pode ser aberto por qualquer um) não serve para nada.
 */

/**
 * O que o servidor diz sobre o login central
 */
export type OidcInfo = {
  enabled: boolean;
  only: boolean;
  end_session_endpoint?: string | null;
};

/**
 * Sessão devolvida pela troca do ticket (mesmo formato do login por senha)
 */
export type OidcSession = {
  result: "Success";
  _id: string;
  user_id: string;
  token: string;
  name: string;
  id_token: string;
};

const CHAVE_BINDING = "stoat:oidc:binding";
const CHAVE_ID_TOKEN = "stoat:oidc:id_token:";

let infoCache: Promise<OidcInfo> | undefined;

/**
 * Busca (uma vez) se o servidor tem login central
 * @param apiUrl URL da API
 * @returns Informações do login central; desligado se a API não responder
 */
export function fetchOidcInfo(apiUrl: string): Promise<OidcInfo> {
  infoCache ??= fetch(`${apiUrl}/auth/oidc`)
    .then((r) => (r.ok ? r.json() : { enabled: false, only: false }))
    .catch(() => {
      infoCache = undefined;
      return { enabled: false, only: false };
    });

  return infoCache;
}

/**
 * Segredo deste navegador que amarra o ticket a quem começou o login
 * @returns binding
 */
function binding(): string {
  let valor = localStorage.getItem(CHAVE_BINDING);
  if (!valor) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    valor = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(CHAVE_BINDING, valor);
  }

  return valor;
}

/**
 * Começa o login central
 *
 * No navegador, segue para o provedor nesta aba. No app desktop, abre no
 * navegador do sistema (o Google recusa login dentro de app embutido) e a
 * volta chega pelo deep link `stoat://login`.
 * @param apiUrl URL da API
 * @param idp `keycloak` mostra a tela do provedor em vez de ir direto ao Google
 */
export function startOidcLogin(apiUrl: string, idp?: string) {
  const desktop = !!window.native;
  const params = new URLSearchParams({
    redirect: desktop ? "stoat://login" : `${location.origin}/login`,
    binding: binding(),
    name: desktop ? "Stoat Desktop" : "Stoat for Web",
  });
  if (idp) params.set("idp", idp);

  const url = `${apiUrl}/auth/oidc/authorize?${params}`;
  if (desktop) {
    window.open(url, "_blank");
  } else {
    location.href = url;
  }
}

/**
 * Troca o ticket recebido pela sessão
 * @param apiUrl URL da API
 * @param ticket Ticket de `?oidc_ticket=`
 * @returns Sessão
 */
export async function exchangeOidcTicket(
  apiUrl: string,
  ticket: string,
): Promise<OidcSession> {
  const resposta = await fetch(`${apiUrl}/auth/oidc/exchange`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ticket, binding: binding() }),
  });
  if (!resposta.ok) throw { type: "InvalidToken" };

  const sessao = (await resposta.json()) as OidcSession;
  if (sessao.id_token) {
    localStorage.setItem(CHAVE_ID_TOKEN + sessao.user_id, sessao.id_token);
  }

  return sessao;
}

/**
 * Encerra também a sessão no provedor, se o login foi pelo login central
 *
 * No app desktop o provedor está no navegador do sistema, então só
 * esquecemos o token: abrir o navegador ao sair seria estranho.
 * @param apiUrl URL da API
 * @param userId Usuário que saiu
 */
export async function endOidcSession(apiUrl: string, userId?: string) {
  if (!userId) return;
  const idToken = localStorage.getItem(CHAVE_ID_TOKEN + userId);
  if (!idToken) return;
  localStorage.removeItem(CHAVE_ID_TOKEN + userId);
  if (window.native) return;

  const info = await fetchOidcInfo(apiUrl);
  if (!info.end_session_endpoint) return;

  const params = new URLSearchParams({
    id_token_hint: idToken,
    post_logout_redirect_uri: `${location.origin}/login`,
  });
  location.href = `${info.end_session_endpoint}?${params}`;
}
