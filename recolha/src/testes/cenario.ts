// Só para testes: um catálogo publicado de EXEMPLO com as quatro lojas da 1.ª vaga e ofertas que
// apontam para as páginas de amostra da Tarefa 3 (lidas a 15/12/2026). Nada disto é publicado.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dadosExemploCatalogo } from '../../../core/catalogo/testes/exemplo'
import { construirCatalogo } from '../../../core/dados/catalogo'
import type { CatalogoPublicado, Fonte, Loja, Oferta, Variante } from '../../../core/dados/esquemas'
import { criarRedeFalsa, type RedeFalsa } from './rede-falsa'

export const SITE = 'https://site.exemplo'
export const CATALOGO_URL = `${SITE}/perfume-advisor/dados/catalogo.json`

export const PAGINAS = {
  primor: 'https://pt.primor.eu/pt_pt/calvin-klein-ck-one-colonia-unisex-111565.html',
  notino: 'https://www.notino.pt/hermes/un-jardin-sur-le-nil-eau-de-toilette-unissexo/p-80857/',
  'perfumes-companhia': 'https://www.perfumesecompanhia.pt/pt/dior-sauvage-eau-de-parfum/407225.html',
  douglas: 'https://www.douglas.pt/p/dior-sauvage-eau-de-toilette-876970',
} as const

const AMOSTRAS: Record<keyof typeof PAGINAS, string> = {
  primor: 'primor-ck-one.html',
  notino: 'notino-jardin-sur-le-nil.html',
  'perfumes-companhia': 'perfumes-companhia-sauvage-edp.html',
  douglas: 'douglas-sauvage-edt.html',
}

export const amostra = (loja: keyof typeof PAGINAS): string =>
  readFileSync(fileURLToPath(new URL(`../../../core/precos/testes/paginas/${AMOSTRAS[loja]}`, import.meta.url).href), 'utf8')

const fonte: Fonte = { url: 'https://exemplo.pt/fonte', consultadaEm: '2026-12-15', tipo: 'outra' }
const variante = (id: string, volumeMl: number, ean: string, formato: Variante['formato'] = 'normal'): Variante => ({
  id,
  volumeMl,
  formato,
  ean,
  eanFonte: fonte,
  fonte,
})

export function catalogoDeTeste(agora: Date, ajustar?: (d: ReturnType<typeof dadosExemploCatalogo>) => void): CatalogoPublicado {
  const d = dadosExemploCatalogo()
  const variantes: Record<string, Variante[]> = {
    'marca-teste-savage-edt': [variante('ck-one-100', 100, '0088300607402'), variante('ck-one-50', 50, '0088300107681')],
    // Na Notino, o frasco de 100 ml é recarregável.
    'marca-teste-out-loud-edt': [variante('nil-100', 100, '3346138900087', 'recarregavel')],
    'dior-sauvage-edp': [variante('sauvage-edp-100', 100, '3348901608053')],
    'dior-sauvage-edt': [variante('sauvage-edt-60', 60, '3348901250153')],
  }
  for (const { perfume } of d.perfumes) if (variantes[perfume.id]) perfume.variantes = variantes[perfume.id]!
  const termos = { url: 'https://loja.exemplo/termos', revistosEm: '2026-12-16', resumo: 'Termos de exemplo.' }
  const loja = (id: string, nome: string): Loja => ({
    id,
    nome,
    site: new URL(PAGINAS[id as keyof typeof PAGINAS]).origin,
    pais: 'PT',
    moeda: 'EUR',
    conector: 'pagina_produto',
    ativa: true,
    termos,
    intervaloHoras: 24,
    atrasoMinimoSegundos: 20,
  })
  d.lojas = [loja('primor', 'Primor'), loja('notino', 'Notino'), loja('perfumes-companhia', 'Perfumes & Companhia'), loja('douglas', 'Douglas')]
  const oferta = (lojaId: keyof typeof PAGINAS, varianteId: string): Oferta => ({
    id: `${lojaId}-${varianteId}`,
    varianteId,
    lojaId,
    url: PAGINAS[lojaId],
    origem: 'automatica',
    confirmadaPor: 'ean',
  })
  d.ofertas = [
    oferta('primor', 'ck-one-100'),
    oferta('primor', 'ck-one-50'),
    oferta('notino', 'nil-100'),
    oferta('perfumes-companhia', 'sauvage-edp-100'),
    oferta('douglas', 'sauvage-edt-60'),
  ]
  ajustar?.(d)
  return construirCatalogo(d, agora)
}

/** Rede com o catálogo publicado, robots.txt que permitem as páginas, as amostras e o GitHub. */
export function redeDeTeste(catalogo: CatalogoPublicado): RedeFalsa {
  const rede = criarRedeFalsa({
    'dados/ofertas.json': JSON.stringify(catalogo.ofertas, null, 2),
    'dados/descoberta/candidatos.json': '[]\n',
  })
  rede.respostas.set(CATALOGO_URL, JSON.stringify(catalogo))
  for (const [loja, url] of Object.entries(PAGINAS) as Array<[keyof typeof PAGINAS, string]>) {
    rede.respostas.set(url, amostra(loja))
    rede.robots.set(new URL(url).origin, 'User-agent: *\nDisallow: /checkout\n')
  }
  return rede
}

/** Hora de Lisboa em dezembro de 2026 (inverno: igual a UTC). */
export const lisboa = (dia: number, hora: number, minuto: number) => new Date(Date.UTC(2026, 11, dia, hora, minuto))
