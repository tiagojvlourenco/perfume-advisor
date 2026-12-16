// Ajudas comuns aos leitores: navegar no JSON-LD, preço com moeda, disponibilidade e fim dos blocos.
import { normalizarGtin } from '../../dados/ean'
import { centimosDe, concentracaoNoTexto, formatoNoTexto } from '../texto'
import type { OfertaLida } from '../tipos'

export type No = Record<string, unknown>

export const PRODUTO = /"@type"\s*:\s*"Product"/

export function lista(v: unknown): No[] {
  if (Array.isArray(v)) return v.filter((x): x is No => typeof x === 'object' && x !== null)
  return typeof v === 'object' && v !== null ? [v as No] : []
}

/** Todos os nós com o `@type` dado, incluindo os que estão em `@graph` ou em listas. */
export function nosDoTipo(blocos: unknown[], tipo: string): No[] {
  const encontrados: No[] = []
  const visitar = (v: unknown) => {
    for (const n of lista(v)) {
      const t = n['@type']
      if (t === tipo || (Array.isArray(t) && t.includes(tipo))) encontrados.push(n)
      if (n['@graph']) visitar(n['@graph'])
    }
  }
  for (const b of blocos) visitar(b)
  return encontrados
}

export function textoDe(v: unknown): string | undefined {
  if (typeof v === 'number') return String(v)
  if (typeof v !== 'string') return undefined
  const t = v.trim()
  return t === '' ? undefined : t
}

export function disponibilidadeDe(v: unknown): OfertaLida['disponibilidade'] {
  const t = typeof v === 'string' ? v : ''
  if (/InStock$/.test(t)) return 'disponivel'
  if (/(OutOfStock|SoldOut)$/.test(t)) return 'esgotado'
  return 'desconhecido'
}

/** Preço em cêntimos só quando a moeda é EUR (ou não vem indicada, nas páginas portuguesas). */
export function precoEmEuros(preco: unknown, moeda: unknown): number | undefined {
  if (moeda !== undefined && moeda !== 'EUR') return undefined
  return centimosDe(preco)
}

/** Monta uma oferta lida com todos os campos presentes (os que faltam ficam `undefined`). */
export function ofertaLida(c: {
  nome?: string
  volumeMl?: number
  concentracaoTexto?: string
  ean?: unknown
  sku?: unknown
  url?: string
  precoCentimos?: number
  disponibilidade: OfertaLida['disponibilidade']
  daLigacao: boolean
  formato?: OfertaLida['formato']
}): OfertaLida {
  const textoConcentracao = c.concentracaoTexto ?? c.nome ?? ''
  return {
    nome: c.nome,
    volumeMl: c.volumeMl !== undefined && c.volumeMl > 0 ? c.volumeMl : undefined,
    formato: c.formato ?? formatoNoTexto(c.nome ?? ''),
    concentracao: concentracaoNoTexto(textoConcentracao),
    ean: typeof c.ean === 'string' || typeof c.ean === 'number' ? normalizarGtin(String(c.ean)) : undefined,
    sku: textoDe(c.sku),
    url: c.url,
    precoCentimos: c.precoCentimos,
    disponibilidade: c.disponibilidade,
    daLigacao: c.daLigacao,
  }
}

export function absoluto(url: unknown, base: string): string | undefined {
  if (typeof url !== 'string' || url.trim() === '') return undefined
  try {
    return new URL(url, base).href
  } catch {
    return undefined
  }
}

/**
 * Verdadeiro se, no texto novo (a partir de `desde - margem`), fechou um bloco JSON-LD cujo conteúdo
 * corresponde a `padrao`. Procura só no texto novo e recua até ao início de cada bloco que fecha.
 */
export function fechouBloco(texto: string, desde: number, padrao: RegExp, margem = 64): boolean {
  let fim = texto.indexOf('</script>', Math.max(0, desde - margem))
  while (fim !== -1) {
    const inicio = texto.lastIndexOf('<script', fim)
    const fimAbertura = inicio === -1 ? -1 : texto.indexOf('>', inicio)
    if (fimAbertura !== -1 && fimAbertura < fim) {
      const abertura = texto.slice(inicio, fimAbertura + 1)
      if (/application\/ld\+json/i.test(abertura) && padrao.test(texto.slice(fimAbertura + 1, fim))) return true
    }
    fim = texto.indexOf('</script>', fim + 9)
  }
  return false
}

/** Verdadeiro se o texto já tem um bloco JSON-LD completo com o padrão (procura no texto todo). */
export function temBlocoFechado(texto: string, padrao: RegExp): boolean {
  const m = padrao.exec(texto)
  return m !== null && texto.indexOf('</script>', m.index) !== -1
}
