// Perfume já ligado à marca, linha, família e notas, pronto a mostrar e a pesquisar.
import type { CatalogoPublicado, Familia, Linha, Marca, Nota, Perfume } from '../dados/esquemas'

export interface PerfumeVista {
  perfume: Perfume
  marca: Marca
  linha?: Linha
  familia?: Familia
  /** Todas as notas, sem repetições, pela ordem saída → coração → fundo → notas principais. */
  notas: Nota[]
}

export function criarVistas(c: CatalogoPublicado): PerfumeVista[] {
  const marcas = new Map(c.marcas.map((m) => [m.id, m]))
  const linhas = new Map(c.linhas.map((l) => [l.id, l]))
  const familias = new Map(c.familias.map((f) => [f.id, f]))
  const notas = new Map(c.notas.map((n) => [n.id, n]))

  const vistas: PerfumeVista[] = []
  for (const perfume of c.perfumes) {
    const marca = marcas.get(perfume.marcaId)
    if (!marca) continue // a integridade dos dados garante a marca; isto só protege a app
    const n = perfume.notas
    const ids = n ? [...new Set([...n.saida, ...n.coracao, ...n.fundo, ...n.semPiramide])] : []
    vistas.push({
      perfume,
      marca,
      linha: perfume.linhaId ? linhas.get(perfume.linhaId) : undefined,
      familia: perfume.familia ? familias.get(perfume.familia.id) : undefined,
      notas: ids.flatMap((id) => notas.get(id) ?? []),
    })
  }
  return vistas
}
