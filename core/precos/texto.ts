// Interpretação do texto dos produtos nas lojas: concentração, formato, volume e preço.
import type { Concentracao, Formato } from '../dados/esquemas'

function normalizar(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

export function concentracaoNoTexto(t: string): Concentracao | undefined {
  const n = normalizar(t)
  if (/\bextrait\b/.test(n)) return 'extrait_de_parfum'
  if (/\beau de parfum\b|\bedp\b/.test(n)) return 'eau_de_parfum'
  if (/\beau de toilette\b|\bedt\b/.test(n)) return 'eau_de_toilette'
  if (/\beau de cologne\b|\bedc\b/.test(n)) return 'eau_de_cologne'
  if (/\beau fraiche\b/.test(n)) return 'eau_fraiche'
  if (/\bparfum\b/.test(n)) return 'parfum'
  return undefined
}

export function formatoNoTexto(t: string): Formato {
  const n = normalizar(t)
  if (/\brecarga\b|\brefill\b/.test(n)) return 'recarga'
  if (/\bcoffret\b|\bestojo\b|\bgift set\b/.test(n)) return 'coffret'
  if (/\btester\b/.test(n)) return 'tester'
  if (/\bminiatura\b/.test(n)) return 'miniatura'
  if (/\brecarregavel\b|\brefillable\b/.test(n)) return 'recarregavel'
  return 'normal'
}

/** Volume em ml (só ml; onças e outras unidades ficam de fora). */
export function volumeNoTexto(t: string): number | undefined {
  const m = /(\d+(?:[.,]\d+)?)\s*ml\b/i.exec(t)
  if (!m) return undefined
  const v = Number(m[1]!.replace(',', '.'))
  return v > 0 ? v : undefined
}

/**
 * Converte um preço (número ou texto: «69.3», «69,30 €», «1.234,56», «1,234.56») em cêntimos.
 * Devolve `undefined` se não for possível de ler ou não for positivo.
 */
export function centimosDe(valor: unknown): number | undefined {
  let n: number
  if (typeof valor === 'number') n = valor
  else if (typeof valor === 'string') {
    const t = valor.trim()
    if (t.startsWith('-')) return undefined
    const limpo = t.replace(/[^\d.,]/g, '')
    if (!/\d/.test(limpo)) return undefined
    const ultimoPonto = limpo.lastIndexOf('.')
    const ultimaVirgula = limpo.lastIndexOf(',')
    let decimal: string | undefined
    if (ultimoPonto >= 0 && ultimaVirgula >= 0) decimal = ultimoPonto > ultimaVirgula ? '.' : ','
    else {
      const sep = ultimoPonto >= 0 ? '.' : ultimaVirgula >= 0 ? ',' : undefined
      // Um só separador, uma só vez e seguido de 1 ou 2 algarismos: é a parte decimal; senão, milhares.
      if (sep && limpo.split(sep).length === 2 && /^\d{1,2}$/.test(limpo.split(sep)[1]!)) decimal = sep
    }
    const milhares = decimal === '.' ? ',' : '.'
    const semMilhares = decimal ? limpo.split(milhares).join('') : limpo.replace(/[.,]/g, '')
    n = Number(decimal ? semMilhares.replace(decimal, '.') : semMilhares)
  } else return undefined
  if (!Number.isFinite(n) || n <= 0) return undefined
  return Math.round(n * 100)
}
