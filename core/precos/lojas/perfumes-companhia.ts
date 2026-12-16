// Perfumes & Companhia: bloco Product dentro de @graph, com uma só oferta (a do tamanho da ligação).
// Não indica o volume: a variante só se confirma pelo EAN.
import { blocosJsonLd } from '../leitura'
import type { LeitorLoja } from '../tipos'
import { disponibilidadeDe, fechouBloco, lista, nosDoTipo, ofertaLida, precoEmEuros, PRODUTO, textoDe } from './comum'

export const perfumesCompanhia: LeitorLoja = {
  lojaId: 'perfumes-companhia',
  completo: (texto, desde) => fechouBloco(texto, desde, PRODUTO),
  ler(texto, url) {
    const produto = nosDoTipo(blocosJsonLd(texto), 'Product')[0]
    const oferta = lista(produto?.offers)[0]
    if (!produto || !oferta) return undefined
    const marca = textoDe(lista(produto.brand)[0]?.name)
    const nome = textoDe(produto.name)
    return [
      ofertaLida({
        nome: [marca, nome].filter(Boolean).join(' ') || undefined,
        ean: produto.gtin13,
        sku: produto.sku,
        url,
        precoCentimos: precoEmEuros(oferta.price, oferta.priceCurrency),
        disponibilidade: disponibilidadeDe(oferta.availability),
        daLigacao: true,
      }),
    ]
  },
}
