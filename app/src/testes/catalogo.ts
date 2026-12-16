// Ajudas de teste: catálogos publicados de EXEMPLO (nunca usados fora dos testes).
import { construirCatalogo } from '@core/dados/catalogo'
import type { CatalogoPublicado, DadosFonte } from '@core/dados/esquemas'
import { dadosExemplo } from '@core/dados/testes/exemplo'

const GERADO = new Date('2026-12-13T08:00:00.000Z')

export function catalogoVazio(): CatalogoPublicado {
  const vazio: DadosFonte = {
    marcas: [], linhas: [], familias: [], acordes: [], notas: [], perfumes: [],
    lojas: [], ofertas: [], precosAtuais: [], precosManuais: [],
    historico: [], execucoes: [], recolha: { lojas: [] }, candidatos: [], resultadosDescoberta: [],
  }
  return construirCatalogo(vazio, GERADO)
}

export function catalogoComUmPerfume(): CatalogoPublicado {
  return construirCatalogo(dadosExemplo(), GERADO)
}

export { catalogoExemplo } from '@core/catalogo/testes/exemplo'
