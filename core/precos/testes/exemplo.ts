// Catálogo de EXEMPLO com preços, só para testes (unidade e ponta a ponta). Lojas, preços e datas
// são fictícios, nunca são publicados nem apresentados como reais. As datas são relativas a `agora`.
import { construirCatalogo } from '../../dados/catalogo'
import type { CatalogoPublicado, Episodio, EstadoOferta, Loja, Oferta } from '../../dados/esquemas'
import { dadosExemploCatalogo } from '../../catalogo/testes/exemplo'

export function catalogoComPrecos(agora: Date): CatalogoPublicado {
  const ha = (horas: number) => new Date(agora.getTime() - horas * 3_600_000).toISOString()
  const d = dadosExemploCatalogo()

  const sauvageEdp = d.perfumes.find((p) => p.perfume.id === 'dior-sauvage-edp')!.perfume
  sauvageEdp.variantes = [{ ...sauvageEdp.variantes[0]!, id: 'dior-sauvage-edp-60', volumeMl: 60 }, sauvageEdp.variantes[0]!]

  const termos = { url: 'https://loja.exemplo/termos', revistosEm: '2026-12-15', resumo: 'Termos de exemplo.' }
  const loja = (id: string, nome: string, extra: Partial<Loja> = {}): Loja => ({
    id,
    nome,
    site: `https://${id}.exemplo`,
    pais: 'PT',
    moeda: 'EUR',
    conector: 'pagina_produto',
    ativa: true,
    termos,
    intervaloHoras: 24,
    atrasoMinimoSegundos: 20,
    ...extra,
  })
  d.lojas = [
    loja('loja-a', 'Loja A'),
    loja('loja-b', 'Loja B'),
    loja('loja-c', 'Loja C', { ativa: false, termos: undefined }),
    loja('loja-d', 'Loja D'),
    loja('loja-m', 'Loja M', { conector: 'manual', termos: undefined }),
  ]

  const oferta = (lojaId: string, varianteId: string, confirmada = true): Oferta => ({
    id: `${lojaId}-${varianteId}`,
    varianteId,
    lojaId,
    url: `https://${lojaId}.exemplo/p/${varianteId}`,
    origem: lojaId === 'loja-m' ? 'manual' : 'automatica',
    confirmadaPor: lojaId === 'loja-m' ? 'manual' : confirmada ? 'ean' : undefined,
  })
  d.ofertas = [
    oferta('loja-a', 'dior-sauvage-edp-100'),
    oferta('loja-b', 'dior-sauvage-edp-100'),
    oferta('loja-c', 'dior-sauvage-edp-100'),
    oferta('loja-d', 'dior-sauvage-edp-100'),
    oferta('loja-m', 'dior-sauvage-edp-100'),
    oferta('loja-a', 'dior-sauvage-edp-60'),
    oferta('loja-b', 'dior-sauvage-edp-60'),
    oferta('loja-a', 'dior-sauvage-edt-100'),
    oferta('loja-d', 'dior-sauvage-edt-100'),
    oferta('loja-a', 'chanel-bleu-de-chanel-edp-100'),
    oferta('loja-b', 'chanel-bleu-de-chanel-edp-100'),
    oferta('loja-d', 'chanel-bleu-de-chanel-edp-100'),
    oferta('loja-a', 'dior-jadore-edp-100'),
    oferta('loja-b', 'dior-jadore-edp-100'),
    oferta('loja-a', 'chanel-n5-edp-100', false),
    oferta('loja-b', 'chanel-n5-edp-100'),
    oferta('loja-m', 'chanel-n5-edp-100'),
  ]

  const ok = (ofertaId: string, preco: number, horas: number, extra: Partial<EstadoOferta> = {}): EstadoOferta => ({
    ofertaId,
    precoCentimos: preco,
    disponibilidade: 'disponivel',
    ultimaTentativaEm: ha(horas),
    ultimaVerificacaoOkEm: ha(horas),
    ultimoEstado: 'ok',
    ...extra,
  })
  const erro = (ofertaId: string, estado: EstadoOferta['ultimoEstado'], extra: Partial<EstadoOferta>): EstadoOferta => ({
    ofertaId,
    disponibilidade: 'disponivel',
    ultimaTentativaEm: ha(1),
    ultimoEstado: estado,
    ...extra,
  })
  d.precosAtuais = [
    ok('loja-a-dior-sauvage-edp-100', 8990, 2, { precoAnteriorCentimos: 9990 }),
    ok('loja-b-dior-sauvage-edp-100', 8500, 3, { disponibilidade: 'esgotado' }),
    ok('loja-c-dior-sauvage-edp-100', 7000, 2),
    erro('loja-d-dior-sauvage-edp-100', 'anomalia', { precoCentimos: 9200, ultimaVerificacaoOkEm: ha(26), ultimoErro: 'preço invulgar' }),
    ok('loja-a-dior-sauvage-edp-60', 6200, 5),
    ok('loja-b-dior-sauvage-edp-60', 5900, 40),
    ok('loja-a-dior-sauvage-edt-100', 7500, 1, { precoAnteriorCentimos: 9000 }),
    erro('loja-d-dior-sauvage-edt-100', 'variante_nao_confirmada', { precoCentimos: 7000, ultimaVerificacaoOkEm: ha(30), ultimoErro: 'EAN diferente: 3348901250153' }),
    erro('loja-a-chanel-bleu-de-chanel-edp-100', 'erro_http', { precoCentimos: 11000, ultimaVerificacaoOkEm: ha(50), codigoHttp: 404 }),
    erro('loja-b-chanel-bleu-de-chanel-edp-100', 'erro_http', { precoCentimos: 10800, ultimaVerificacaoOkEm: ha(30), codigoHttp: 503 }),
    erro('loja-d-chanel-bleu-de-chanel-edp-100', 'bloqueado', { codigoHttp: 403 }),
    erro('loja-b-dior-jadore-edp-100', 'erro_leitura', { precoCentimos: 9900, ultimaVerificacaoOkEm: ha(10) }),
    ok('loja-a-chanel-n5-edp-100', 12000, 2, { precoAnteriorCentimos: 12500 }),
    ok('loja-b-chanel-n5-edp-100', 11500, 2, { precoAnteriorCentimos: 12000 }),
  ]
  d.precosManuais = [
    { ofertaId: 'loja-m-dior-sauvage-edp-100', precoCentimos: 8000, disponibilidade: 'disponivel', registadoEm: ha(24) },
    { ofertaId: 'loja-m-chanel-n5-edp-100', precoCentimos: 11000, disponibilidade: 'disponivel', registadoEm: ha(24 * 8) },
  ]

  const ep = (ofertaId: string, horas: number, preco?: number, disponibilidade: Episodio['disponibilidade'] = 'disponivel'): Episodio => ({
    ofertaId,
    desde: ha(horas),
    ...(preco !== undefined ? { precoCentimos: preco } : {}),
    disponibilidade,
  })
  d.historico = [
    ep('loja-a-dior-sauvage-edp-100', 24 * 200, 7000),
    ep('loja-a-dior-sauvage-edp-100', 24 * 120, 9500),
    ep('loja-a-dior-sauvage-edp-100', 24 * 60, 9990),
    ep('loja-a-dior-sauvage-edp-100', 24, 8990),
    ep('loja-b-dior-sauvage-edp-100', 24 * 5, 8500),
    ep('loja-b-dior-sauvage-edp-100', 3, undefined, 'esgotado'),
    ep('loja-a-dior-sauvage-edt-100', 24 * 30, 9000),
    ep('loja-a-dior-sauvage-edt-100', 1, 7500),
  ]
  d.recolha = {
    publicadoEm: ha(2),
    cicloIniciadoEm: ha(3),
    cicloTerminadoEm: ha(2),
    lojas: [
      { lojaId: 'loja-a', estado: 'ativa', ok: 5, erros: 1, bloqueios: 0, ultimoErro: 'HTTP 404' },
      { lojaId: 'loja-b', estado: 'ativa', ok: 3, erros: 2, bloqueios: 0 },
      { lojaId: 'loja-d', estado: 'pausada', pausadaAte: new Date(agora.getTime() + 20 * 3_600_000).toISOString(), ok: 0, erros: 1, bloqueios: 1, ultimoErro: 'HTTP 403' },
      { lojaId: 'loja-m', estado: 'manual', ok: 0, erros: 0, bloqueios: 0 },
    ],
  }
  return construirCatalogo(d, agora)
}
