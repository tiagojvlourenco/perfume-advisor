// Douglas: sem JSON-LD de produto. Lê, por esta ordem, JSON-LD, microdados (gtin13, Offer) e Open Graph.
// O tamanho é o do botão escolhido (checked) no seletor de tamanhos da página.
import { blocosJsonLd } from '../leitura'
import { volumeNoTexto } from '../texto'
import type { LeitorLoja } from '../tipos'
import { disponibilidadeDe, lista, nosDoTipo, ofertaLida, precoEmEuros, textoDe } from './comum'

const ESCOLHIDO = /<input\b[^>]*\bchecked\b[^>]*>\s*<label\b[^>]*\btitle="([^"]*)"/i

function conteudoMeta(texto: string, atributo: 'itemprop' | 'property', nome: string): string | undefined {
  const m = new RegExp(`<meta\\b[^>]*\\b${atributo}="${nome}"[^>]*\\bcontent="([^"]*)"`, 'i').exec(texto)
  return m ? textoDe(m[1]) : undefined
}

export const douglas: LeitorLoja = {
  lojaId: 'douglas',
  completo(texto, desde) {
    // O par botão + etiqueta tem várias centenas de caracteres: procura com margem de 2 KB.
    if (!ESCOLHIDO.test(texto.slice(Math.max(0, desde - 2048)))) return false
    return texto.includes('itemprop="gtin13"') && texto.includes('itemprop="price"')
  },
  ler(texto, url) {
    const produtoLd = nosDoTipo(blocosJsonLd(texto), 'Product')[0]
    const ofertaLd = lista(produtoLd?.offers)[0]
    let preco: number | undefined
    if (ofertaLd) preco = precoEmEuros(ofertaLd.price, ofertaLd.priceCurrency)
    else if (conteudoMeta(texto, 'itemprop', 'price')) {
      preco = precoEmEuros(conteudoMeta(texto, 'itemprop', 'price'), conteudoMeta(texto, 'itemprop', 'priceCurrency'))
    } else {
      preco = precoEmEuros(
        conteudoMeta(texto, 'property', 'product:price:amount'),
        conteudoMeta(texto, 'property', 'product:price:currency'),
      )
    }
    const ean = produtoLd?.gtin13 ?? conteudoMeta(texto, 'itemprop', 'gtin13')
    if (preco === undefined && ean === undefined) return undefined
    const titulo = conteudoMeta(texto, 'property', 'og:title')?.split(/ compre online| \| /)[0]
    const escolhido = ESCOLHIDO.exec(texto)?.[1]
    return [
      ofertaLida({
        nome: textoDe(produtoLd?.name) ?? titulo,
        volumeMl: escolhido ? volumeNoTexto(escolhido) : undefined,
        ean,
        sku: produtoLd?.sku,
        url,
        precoCentimos: preco,
        disponibilidade: disponibilidadeDe(ofertaLd?.availability),
        daLigacao: true,
      }),
    ]
  },
}
