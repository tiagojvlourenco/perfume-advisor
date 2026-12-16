// Primor: bloco Product (ofertas por sku) + bloco gs1:Product (volume e EAN de cada sku). Página única.
import { blocosJsonLd } from '../leitura'
import type { LeitorLoja, OfertaLida } from '../tipos'
import {
  disponibilidadeDe,
  fechouBloco,
  lista,
  nosDoTipo,
  ofertaLida,
  precoEmEuros,
  PRODUTO,
  temBlocoFechado,
  textoDe,
  type No,
} from './comum'

const GS1 = /gs1:Product/

export const primor: LeitorLoja = {
  lojaId: 'primor',
  completo(texto, desde) {
    if (!fechouBloco(texto, desde, GS1) && !fechouBloco(texto, desde, PRODUTO)) return false
    return temBlocoFechado(texto, PRODUTO) && temBlocoFechado(texto, GS1)
  },
  ler(texto, url) {
    const blocos = blocosJsonLd(texto)
    const produto = nosDoTipo(blocos, 'Product')[0]
    const gs1 = nosDoTipo(blocos, 'gs1:Product')[0]
    if (!produto || !gs1) return undefined
    const variantes = new Map<string, No>()
    for (const v of lista(gs1['gs1:hasVariant'])) {
      const sku = String(v['@id'] ?? '').split('#variant-')[1]
      if (sku) variantes.set(sku, v)
    }
    const lidas: OfertaLida[] = lista(produto.offers).map((o) => {
      const sku = textoDe(o.sku)
      const v = sku ? variantes.get(sku) : undefined
      const conteudo = lista(v?.['gs1:netContent'])[0]
      const volume = conteudo?.['gs1:unitCode'] === 'MLT' ? Number(conteudo['gs1:value']) : undefined
      return ofertaLida({
        nome: textoDe(v?.['gs1:productName']) ?? textoDe(o.name) ?? textoDe(produto.name),
        volumeMl: volume !== undefined && Number.isFinite(volume) ? volume : undefined,
        ean: v?.['gs1:gtin'],
        sku,
        url,
        precoCentimos: precoEmEuros(o.price, o.priceCurrency),
        disponibilidade: disponibilidadeDe(o.availability),
        daLigacao: true,
      })
    })
    return lidas.length > 0 ? lidas : undefined
  },
}
