/**
 * Guarda a origem da visita (UTMs, gclid/gbraid/wbraid, fbclid, referrer e URL
 * de chegada) para mandar junto com o lead.
 *
 * Duas memorias:
 * - Clique com parametro de rastreio (anuncio) fica no localStorage por 90
 *   dias, a mesma janela de clique do Google Ads. A mae clica no anuncio,
 *   conversa em casa e volta dias depois pela home, sem a query string: sem
 *   isso, o lead chegaria como "Fonte nao identificada" e o clique pago se
 *   perderia. As tres paginas estao no mesmo dominio e dividem esse storage.
 * - Toda chegada tambem fica no sessionStorage (a de anuncio com a hora do
 *   clique), para a primeira pagina da visita valer ate o envio. Chegada
 *   organica fica so ali, sem virar origem velha. E ele que segura o clique
 *   quando o localStorage esta bloqueado.
 *
 * Vale o ultimo clique com parametro, o mesmo criterio do n8n ("clique pago:
 * vale o ultimo"). Visita sem parametro nao apaga o clique guardado.
 *
 * Tudo em try/catch: aba anonima e bloqueador podem negar o storage, e o
 * formulario tem que funcionar igual (cai na URL atual).
 */
import { PARAMETROS_DE_RASTREIO, type Rastreio } from "@/lib/lead";

const CHAVE = "dsp-rastreio";
const VALIDADE_MS = 90 * 24 * 60 * 60 * 1000;
/** Clique mais antigo que isso veio de outra visita: ai a data dele vai junto. */
const OUTRA_VISITA_MS = 30 * 60 * 1000;

type Clique = Rastreio & { clique_em: number };
type Visita = Rastreio & { clique_em?: number };

function lerDaUrl(): Rastreio {
  const rastreio: Rastreio = {};
  try {
    const params = new URLSearchParams(window.location.search);
    for (const p of PARAMETROS_DE_RASTREIO) {
      const v = params.get(p);
      if (v) rastreio[p] = v.slice(0, 300);
    }
    rastreio.pagina_de_entrada = window.location.href.slice(0, 1000);
    if (document.referrer) rastreio.referrer = document.referrer.slice(0, 1000);
  } catch {
    // sem acesso a URL: segue sem rastreio
  }
  return rastreio;
}

function temOrigem(r: Rastreio) {
  return PARAMETROS_DE_RASTREIO.some((p) => r[p]);
}

/** O clique guardado, se ainda estiver dentro dos 90 dias. */
function cliqueGuardado(): Clique | null {
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (!salvo) return null;
    const clique = JSON.parse(salvo) as Clique;
    if (typeof clique.clique_em !== "number" || Date.now() - clique.clique_em > VALIDADE_MS) {
      localStorage.removeItem(CHAVE);
      return null;
    }
    return clique;
  } catch {
    return null;
  }
}

/** Data e hora de Brasilia (sem horario de verao desde 2019), com o fuso. */
function dataDeBrasilia(ms: number) {
  return new Date(ms - 3 * 60 * 60 * 1000).toISOString().slice(0, 19) + "-03:00";
}

/** Tira a hora interna e, se o clique foi em outra visita, poe a data dele. */
function paraEnvio({ clique_em, ...rastreio }: Visita): Rastreio {
  if (typeof clique_em === "number" && Date.now() - clique_em > OUTRA_VISITA_MS) {
    rastreio.data_do_clique = dataDeBrasilia(clique_em);
  }
  return rastreio;
}

/** Chamar uma vez ao carregar a pagina. */
export function guardarRastreio() {
  const atual = lerDaUrl();
  const anuncio = temOrigem(atual);
  const visita: Visita = anuncio ? { ...atual, clique_em: Date.now() } : atual;
  if (anuncio) {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(visita));
    } catch {
      // storage bloqueado: o sessionStorage abaixo segura a visita
    }
  }
  try {
    // Chegada nova com parametro substitui; sem parametro, mantem a primeira pagina da visita.
    if (anuncio || !sessionStorage.getItem(CHAVE)) {
      sessionStorage.setItem(CHAVE, JSON.stringify(visita));
    }
  } catch {
    // storage bloqueado: lerRastreio() cai na URL atual
  }
}

export function lerRastreio(): Rastreio {
  const clique = cliqueGuardado();
  if (clique) return paraEnvio(clique);
  try {
    const salvo = sessionStorage.getItem(CHAVE);
    if (salvo) return paraEnvio(JSON.parse(salvo) as Visita);
  } catch {
    // storage bloqueado ou corrompido
  }
  return lerDaUrl();
}
