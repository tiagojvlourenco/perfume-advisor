// Texto comparável para a pesquisa: sem acentos, maiúsculas, apóstrofos nem pontuação.

/** «J’adore» → «jadore»; «N°5» → «n 5»; «Bleu-de-Chanel» → «bleu de chanel». */
export function normalizar(t: string): string {
  return t
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’‘`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function palavras(t: string): string[] {
  const n = normalizar(t)
  return n ? n.split(' ') : []
}

/**
 * Distância de Damerau-Levenshtein (variante «optimal string alignment»): letras a mais, em falta,
 * trocadas e duas vizinhas invertidas contam 1. Para no limite: acima de `max` devolve `max + 1`.
 */
export function distanciaAte(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let antepenultima: number[] = []
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const atual = [i]
    let menor = i
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1
      let d = Math.min(anterior[j]! + 1, atual[j - 1]! + 1, anterior[j - 1]! + custo)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d = Math.min(d, antepenultima[j - 2]! + 1)
      }
      atual[j] = d
      menor = Math.min(menor, d)
    }
    if (menor > max) return max + 1
    antepenultima = anterior
    anterior = atual
  }
  return Math.min(anterior[b.length]!, max + 1)
}
