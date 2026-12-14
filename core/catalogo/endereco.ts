// Estado do ecrã Explorar no endereço (#/explorar?q=…&genero=…), para «voltar» e ligações guardadas.
import type { CatalogoPublicado } from '../dados/esquemas'
import { FACETAS, FILTROS_VAZIOS, ORDENS, type Faceta, type Filtros, type Ordem } from './filtros'
import { ROTULO_CONCENTRACAO, ROTULO_GENERO } from './rotulos'

export interface EstadoExplorar {
  termo: string
  filtros: Filtros
  ordem: Ordem
}

export const ordemPorOmissao = (termo: string): Ordem => (termo.trim() ? 'relevancia' : 'nome')

function valoresValidos(c: CatalogoPublicado): Record<Faceta, Set<string>> {
  return {
    genero: new Set(Object.keys(ROTULO_GENERO)),
    familia: new Set(c.familias.map((f) => f.id)),
    concentracao: new Set(Object.keys(ROTULO_CONCENTRACAO)),
    marca: new Set(c.marcas.map((m) => m.id)),
    nota: new Set(c.notas.map((n) => n.id)),
  }
}

/** Lê o estado do endereço, ignorando valores que não existam no catálogo. */
export function lerEstado(p: URLSearchParams, c: CatalogoPublicado): EstadoExplorar {
  const termo = p.get('q') ?? ''
  const validos = valoresValidos(c)
  const filtros: Filtros = { ...FILTROS_VAZIOS }
  for (const faceta of FACETAS) {
    filtros[faceta] = [...new Set(p.getAll(faceta).filter((v) => validos[faceta].has(v)))]
  }
  const pedida = p.get('ordem') as Ordem | null
  const ordem =
    pedida && ORDENS.includes(pedida) && !(pedida === 'relevancia' && !termo.trim()) ? pedida : ordemPorOmissao(termo)
  return { termo, filtros, ordem }
}

export function escreverEstado(e: EstadoExplorar): URLSearchParams {
  const p = new URLSearchParams()
  if (e.termo.trim()) p.set('q', e.termo)
  for (const faceta of FACETAS) for (const v of e.filtros[faceta]) p.append(faceta, v)
  if (e.ordem !== ordemPorOmissao(e.termo)) p.set('ordem', e.ordem)
  return p
}
