import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lerCorpoAte } from '../leitura'
import { LEITORES } from './index'

const amostra = (nome: string) => readFileSync(new URL(`../testes/paginas/${nome}`, import.meta.url), 'utf8')
const URL_PRIMOR = 'https://pt.primor.eu/pt_pt/calvin-klein-ck-one-colonia-unisex-111565.html'
const URL_NOTINO = 'https://www.notino.pt/hermes/un-jardin-sur-le-nil-eau-de-toilette-unissexo/p-80857/'
const URL_PEC = 'https://www.perfumesecompanhia.pt/pt/dior-sauvage-eau-de-parfum/407225.html'
const URL_DOUGLAS = 'https://www.douglas.pt/p/dior-sauvage-eau-de-toilette-876970'

describe('leitores das lojas (amostras reais)', () => {
  it('as chaves são os ids das lojas', () => {
    expect(Object.keys(LEITORES).sort()).toEqual(['douglas', 'notino', 'perfumes-companhia', 'primor'])
    for (const [id, l] of Object.entries(LEITORES)) expect(l.lojaId).toBe(id)
  })

  it('Primor: quatro tamanhos com preço, volume, EAN e disponibilidade', () => {
    const r = LEITORES.primor!.ler(amostra('primor-ck-one.html'), URL_PRIMOR)!
    expect(r.map((o) => o.volumeMl)).toEqual([50, 100, 200, 300])
    expect(r.find((o) => o.volumeMl === 100)).toMatchObject({
      precoCentimos: 2019,
      ean: '0088300607402',
      disponibilidade: 'disponivel',
      formato: 'normal',
      concentracao: 'eau_de_toilette',
      sku: '4AF00230',
      daLigacao: true,
      url: URL_PRIMOR,
    })
    expect(r.find((o) => o.volumeMl === 50)).toMatchObject({
      ean: '0088300107681',
      disponibilidade: 'esgotado',
      precoCentimos: 1693,
    })
    expect(r.every((o) => o.daLigacao)).toBe(true)
  })

  it('Notino: o EAN só fica no tamanho da ligação; a recarga é recarga', () => {
    const r = LEITORES.notino!.ler(amostra('notino-jardin-sur-le-nil.html'), URL_NOTINO)!
    expect(r).toHaveLength(4)
    expect(r.filter((o) => o.daLigacao)).toHaveLength(1)
    expect(r.find((o) => o.daLigacao)).toMatchObject({
      volumeMl: 100,
      ean: '3346138900087',
      precoCentimos: 11900,
      formato: 'recarregavel',
      concentracao: 'eau_de_toilette',
      url: URL_NOTINO,
    })
    expect(r.find((o) => o.volumeMl === 200)).toMatchObject({ formato: 'recarga', ean: undefined, precoCentimos: 16100 })
    expect(r.find((o) => o.volumeMl === 50)).toMatchObject({ formato: 'recarregavel', precoCentimos: 8590 })
    expect(r.every((o) => o.url?.startsWith('https://www.notino.pt/'))).toBe(true)
  })

  it('Perfumes & Companhia: uma oferta com EAN e sem volume', () => {
    expect(LEITORES['perfumes-companhia']!.ler(amostra('perfumes-companhia-sauvage-edp.html'), URL_PEC)).toEqual([
      expect.objectContaining({
        ean: '3348901608053',
        precoCentimos: 6930,
        volumeMl: undefined,
        daLigacao: true,
        disponibilidade: 'disponivel',
        concentracao: 'eau_de_parfum',
        sku: '407225',
      }),
    ])
  })

  it('Douglas: o tamanho escolhido na página, com preço e EAN da amostra', () => {
    expect(LEITORES.douglas!.ler(amostra('douglas-sauvage-edt.html'), URL_DOUGLAS)).toEqual([
      expect.objectContaining({
        volumeMl: 60,
        ean: '3348901250153',
        precoCentimos: 6720,
        formato: 'normal',
        concentracao: 'eau_de_toilette',
        disponibilidade: 'desconhecido',
        daLigacao: true,
        url: URL_DOUGLAS,
      }),
    ])
  })

  it('páginas sem dados dão undefined', () => {
    for (const l of Object.values(LEITORES)) expect(l.ler('<html></html>', 'https://x.pt/p')).toBeUndefined()
  })

  it('preço zero ou ilegível num tamanho disponível não passa como preço', () => {
    const zero = amostra('primor-ck-one.html').replace('"price":20.19', '"price":0')
    const r = LEITORES.primor!.ler(zero, URL_PRIMOR)!
    expect(r.find((o) => o.volumeMl === 100)?.precoCentimos).toBeUndefined()
    const texto = amostra('notino-jardin-sur-le-nil.html').replace('"price":119', '"price":"sob consulta"')
    expect(LEITORES.notino!.ler(texto, URL_NOTINO)!.find((o) => o.daLigacao)?.precoCentimos).toBeUndefined()
  })

  it('moeda diferente de EUR deixa a oferta sem preço', () => {
    const usd = amostra('perfumes-companhia-sauvage-edp.html').replace('"priceCurrency":"EUR"', '"priceCurrency":"USD"')
    expect(usd).not.toBe(amostra('perfumes-companhia-sauvage-edp.html'))
    expect(LEITORES['perfumes-companhia']!.ler(usd, URL_PEC)![0]!.precoCentimos).toBeUndefined()
  })

  it('completo() para logo a seguir aos blocos da Primor', async () => {
    const enchimento = '<div class="x">texto de enchimento</div>\n'.repeat(15_000) // ~600 KB
    const pagina = amostra('primor-ck-one.html').replace('</head><body>', `</head><body>${enchimento}`) + enchimento
    const bytes = new TextEncoder().encode(pagina)
    const fluxo = new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < bytes.length; i += 16_384) c.enqueue(bytes.slice(i, i + 16_384))
        c.close()
      },
    })
    const r = await lerCorpoAte(fluxo, (t, d) => LEITORES.primor!.completo(t, d))
    expect(r.completo).toBe(true)
    expect(r.bytes).toBeLessThan(bytes.length * 0.6)
    expect(LEITORES.primor!.ler(r.texto, URL_PRIMOR)).toHaveLength(4)
  })

  it('completo() só fica verdadeiro com os dados de cada loja', () => {
    const casos: Array<[string, string]> = [
      ['notino', 'notino-jardin-sur-le-nil.html'],
      ['perfumes-companhia', 'perfumes-companhia-sauvage-edp.html'],
      ['douglas', 'douglas-sauvage-edt.html'],
      ['primor', 'primor-ck-one.html'],
    ]
    for (const [loja, ficheiro] of casos) {
      const texto = amostra(ficheiro)
      expect(LEITORES[loja]!.completo(texto, 0)).toBe(true)
      expect(LEITORES[loja]!.completo(texto.slice(0, 400), 0)).toBe(false)
    }
  })
})
