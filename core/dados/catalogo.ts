import { VERSAO_CATALOGO, type CatalogoPublicado, type DadosFonte } from './esquemas'

/**
 * Gera o pacote que a app descarrega. Só entram perfumes «verificado»;
 * as ofertas e os preços das variantes de rascunhos ficam de fora.
 */
export function construirCatalogo(d: DadosFonte, agora: Date): CatalogoPublicado {
  const perfumes = d.perfumes
    .map(({ perfume }) => perfume)
    .filter((p) => p.estado === 'verificado')
    .sort((a, b) => a.id.localeCompare(b.id))
  const variantes = new Set(perfumes.flatMap((p) => p.variantes.map((v) => v.id)))
  const ofertas = d.ofertas.filter((o) => variantes.has(o.varianteId))
  const idsOfertas = new Set(ofertas.map((o) => o.id))

  return {
    versao: VERSAO_CATALOGO,
    geradoEm: agora.toISOString(),
    marcas: d.marcas,
    linhas: d.linhas,
    familias: d.familias,
    acordes: d.acordes,
    notas: d.notas,
    perfumes,
    lojas: d.lojas,
    ofertas,
    precosAtuais: d.precosAtuais.filter((p) => idsOfertas.has(p.ofertaId)),
    precosManuais: d.precosManuais.filter((p) => idsOfertas.has(p.ofertaId)),
  }
}
