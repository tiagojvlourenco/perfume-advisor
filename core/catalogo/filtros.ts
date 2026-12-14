// Filtros combináveis («ou» dentro de cada faceta, «e» entre facetas) e ordenação da lista.
import { ROTULO_CONCENTRACAO } from './rotulos'
import type { PerfumeVista } from './vista'

export const FACETAS = ['genero', 'familia', 'concentracao', 'marca', 'nota'] as const
export type Faceta = (typeof FACETAS)[number]
export type Filtros = Record<Faceta, string[]>

export const FILTROS_VAZIOS: Filtros = { genero: [], familia: [], concentracao: [], marca: [], nota: [] }

/** Valores de um perfume numa faceta (a nota pode ter vários; a família pode não existir). */
export function valoresDe(v: PerfumeVista, faceta: Faceta): string[] {
  switch (faceta) {
    case 'genero':
      return [v.perfume.genero]
    case 'familia':
      return v.perfume.familia ? [v.perfume.familia.id] : []
    case 'concentracao':
      return [v.perfume.concentracao]
    case 'marca':
      return [v.marca.id]
    case 'nota':
      return v.notas.map((n) => n.id)
  }
}

function passa(v: PerfumeVista, f: Filtros, ignorar?: Faceta): boolean {
  return FACETAS.every((faceta) => {
    const escolhidos = f[faceta]
    if (faceta === ignorar || escolhidos.length === 0) return true
    return valoresDe(v, faceta).some((valor) => escolhidos.includes(valor))
  })
}

export function filtrar(vistas: PerfumeVista[], f: Filtros): PerfumeVista[] {
  return vistas.filter((v) => passa(v, f))
}

/** Quantos perfumes ficariam com cada opção da faceta, mantendo os filtros das outras facetas. */
export function contarOpcoes(vistas: PerfumeVista[], f: Filtros, faceta: Faceta): Map<string, number> {
  const contagem = new Map<string, number>()
  for (const v of vistas) {
    if (!passa(v, f, faceta)) continue
    for (const valor of new Set(valoresDe(v, faceta))) contagem.set(valor, (contagem.get(valor) ?? 0) + 1)
  }
  return contagem
}

export type Ordem = 'relevancia' | 'nome' | 'marca'
export const ORDENS: readonly Ordem[] = ['relevancia', 'nome', 'marca']

const colador = new Intl.Collator('pt', { sensitivity: 'base', numeric: true })
const porNome = (a: PerfumeVista, b: PerfumeVista) =>
  colador.compare(a.perfume.nome, b.perfume.nome) ||
  colador.compare(ROTULO_CONCENTRACAO[a.perfume.concentracao], ROTULO_CONCENTRACAO[b.perfume.concentracao])
const porMarca = (a: PerfumeVista, b: PerfumeVista) => colador.compare(a.marca.nome, b.marca.nome)

/** Devolve uma lista nova; «relevância» mantém a ordem recebida (a da pesquisa). */
export function ordenar(vistas: PerfumeVista[], ordem: Ordem): PerfumeVista[] {
  const copia = [...vistas]
  if (ordem === 'nome') copia.sort((a, b) => porNome(a, b) || porMarca(a, b))
  if (ordem === 'marca') copia.sort((a, b) => porMarca(a, b) || porNome(a, b))
  return copia
}
