// Notino: bloco Product com uma oferta por tamanho (cada uma com o seu URL); o gtin13 é só o da ligação.
import { blocosJsonLd } from '../leitura'
import { formatoNoTexto } from '../texto'
import type { LeitorLoja, OfertaLida } from '../tipos'
import {
  absoluto,
  disponibilidadeDe,
  fechouBloco,
  lista,
  nosDoTipo,
  ofertaLida,
  precoEmEuros,
  PRODUTO,
  textoDe,
} from './comum'
import { volumeNoTexto } from '../texto'

export const notino: LeitorLoja = {
  lojaId: 'notino',
  completo: (texto, desde) => fechouBloco(texto, desde, PRODUTO),
  ler(texto, url) {
    const produto = nosDoTipo(blocosJsonLd(texto), 'Product')[0]
    if (!produto) return undefined
    const descricao = `${textoDe(produto.category) ?? ''} ${textoDe(produto.name) ?? ''}`
    const recarregavel = formatoNoTexto(descricao) === 'recarregavel'
    const skuLigacao = textoDe(produto.sku)
    const ofertas = lista(produto.offers).flatMap((o) => (o.offers ? lista(o.offers) : [o]))
    const lidas: OfertaLida[] = ofertas.map((o) => {
      const nome = textoDe(o.name)
      const proprio = formatoNoTexto(nome ?? '')
      const daLigacao = skuLigacao !== undefined && textoDe(o.sku) === skuLigacao
      return ofertaLida({
        nome,
        volumeMl: volumeNoTexto(nome ?? ''),
        formato: proprio !== 'normal' ? proprio : recarregavel ? 'recarregavel' : 'normal',
        concentracaoTexto: `${descricao} ${nome ?? ''}`,
        ean: daLigacao ? produto.gtin13 : undefined,
        sku: o.sku,
        url: absoluto(o.url, url),
        precoCentimos: precoEmEuros(o.price, o.priceCurrency),
        disponibilidade: disponibilidadeDe(o.availability),
        daLigacao,
      })
    })
    return lidas.length > 0 ? lidas : undefined
  },
}
