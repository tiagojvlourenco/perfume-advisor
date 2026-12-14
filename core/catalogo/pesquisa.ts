// Pesquisa no catálogo: ignora acentos, maiúsculas e pontuação, aceita prefixos e pequenos erros.
import { ABREVIATURA_CONCENTRACAO, ROTULO_CONCENTRACAO } from './rotulos'
import { distanciaAte, normalizar, palavras } from './texto'
import type { PerfumeVista } from './vista'

// Peso de cada campo: o nome conta mais do que a linha, a linha mais do que a marca, etc.
const PESO = { nome: 8, linha: 6, marca: 4, concentracao: 3, notas: 2 } as const
// Qualidade da correspondência de uma palavra.
const EXATA = 3
const PREFIXO = 2
const APROXIMADA = 1

interface Entrada {
  vista: PerfumeVista
  campos: Array<{ peso: number; palavras: string[] }>
  /** O nome sem espaços a partir de cada palavra («bleudechanel», «dechanel», «chanel»). */
  nomeJunto: string[]
}

export interface Indice {
  readonly entradas: readonly Entrada[]
}

export function criarIndice(vistas: PerfumeVista[]): Indice {
  return {
    entradas: vistas.map((vista) => {
      const { perfume, marca, linha, notas } = vista
      const nome = palavras(perfume.nome)
      const abreviatura = ABREVIATURA_CONCENTRACAO[perfume.concentracao]
      return {
        vista,
        campos: [
          { peso: PESO.nome, palavras: nome },
          { peso: PESO.linha, palavras: linha ? palavras(linha.nome) : [] },
          { peso: PESO.marca, palavras: palavras(marca.nome) },
          {
            peso: PESO.concentracao,
            palavras: [...palavras(ROTULO_CONCENTRACAO[perfume.concentracao]), ...(abreviatura ? palavras(abreviatura) : [])],
          },
          { peso: PESO.notas, palavras: notas.flatMap((n) => [n.nome, ...n.sinonimos].flatMap(palavras)) },
        ],
        nomeJunto: nome.map((_, i) => nome.slice(i).join('')),
      }
    }),
  }
}

/** Erros aceites: nenhum até 4 letras, 1 com 5, 2 a partir de 6. */
function errosAceites(palavra: string): number {
  if (palavra.length <= 4) return 0
  return palavra.length === 5 ? 1 : 2
}

function qualidade(termo: string, palavra: string): number {
  if (termo === palavra) return EXATA
  if (palavra.startsWith(termo)) return PREFIXO
  const max = errosAceites(termo)
  if (max === 0) return 0
  if (distanciaAte(termo, palavra, max) <= max) return APROXIMADA
  // Também aproximada ao início de uma palavra mais longa («sauvg» → «sauvage»).
  if (palavra.length > termo.length && distanciaAte(termo, palavra.slice(0, termo.length), max) <= max) {
    return APROXIMADA
  }
  return 0
}

function pontuar(e: Entrada, termos: string[], junto: string): number {
  let total = 0
  for (const t of termos) {
    let melhor = 0
    for (const campo of e.campos) {
      for (const p of campo.palavras) melhor = Math.max(melhor, campo.peso * qualidade(t, p))
    }
    if (melhor === 0) {
      total = 0
      break
    }
    total += melhor
  }
  // «n5» encontra «N°5», «bleudechanel» encontra «Bleu de Chanel».
  if (junto.length >= 2 && e.nomeJunto.some((n) => n.startsWith(junto))) {
    total = Math.max(total, PESO.nome * EXATA * termos.length)
  }
  return total
}

/** Perfumes que correspondem a todas as palavras do termo, do mais ao menos relevante. Sem termo, todos. */
export function pesquisar(indice: Indice, termo: string): PerfumeVista[] {
  const termos = palavras(termo)
  if (termos.length === 0) return indice.entradas.map((e) => e.vista)
  const junto = normalizar(termo).replace(/ /g, '')
  return indice.entradas
    .map((e, ordem) => ({ e, ordem, pontos: pontuar(e, termos, junto) }))
    .filter((r) => r.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos || a.ordem - b.ordem)
    .map((r) => r.e.vista)
}
