import { VERSAO_CATALOGO, type CatalogoPublicado, type DadosFonte } from './esquemas'

/**
 * Gera o pacote que a app descarrega. Só entram perfumes «verificado»;
 * as ofertas e os preços das variantes de rascunhos ficam de fora. O histórico publicado
 * cobre só os últimos 400 dias, para o ficheiro não crescer sem fim.
 */
const DIAS_HISTORICO = 400

export function construirCatalogo(d: DadosFonte, agora: Date): CatalogoPublicado {
  const perfumes = d.perfumes
    .map(({ perfume }) => perfume)
    .filter((p) => p.estado === 'verificado')
    .sort((a, b) => a.id.localeCompare(b.id))
  const variantes = new Set(perfumes.flatMap((p) => p.variantes.map((v) => v.id)))
  const ofertas = d.ofertas.filter((o) => variantes.has(o.varianteId))
  const idsOfertas = new Set(ofertas.map((o) => o.id))
  const limiteHistorico = agora.getTime() - DIAS_HISTORICO * 86_400_000
  const historicoPrecos = d.historico
    .filter((e) => idsOfertas.has(e.ofertaId) && Date.parse(e.desde) >= limiteHistorico)
    .sort((a, b) => a.ofertaId.localeCompare(b.ofertaId) || Date.parse(a.desde) - Date.parse(b.desde))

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
    historicoPrecos,
    recolha: d.recolha,
  }
}
