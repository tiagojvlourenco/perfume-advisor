import { describe, expect, it } from 'vitest'
import { blocosJsonLd, lerCorpoAte, pareceDesafio } from './leitura'

const cod = new TextEncoder()

/** Corpo em fluxo que só produz um pedaço quando é lido (sem pré-leitura) e regista o cancelamento. */
function corpo(pedacos: string[]) {
  const registo = { lidos: 0, cancelado: false }
  const fluxo = new ReadableStream<Uint8Array>(
    {
      pull(c) {
        if (registo.lidos >= pedacos.length) return c.close()
        c.enqueue(cod.encode(pedacos[registo.lidos++]!))
      },
      cancel() {
        registo.cancelado = true
      },
    },
    { highWaterMark: 0 },
  )
  return { fluxo, registo }
}

describe('lerCorpoAte', () => {
  it('para de ler quando a página já tem o que é preciso e cancela o resto', async () => {
    const { fluxo, registo } = corpo(['<html>aaa', '<fim>', 'resto que não interessa'])
    const desdes: number[] = []
    const r = await lerCorpoAte(fluxo, (texto, desde) => {
      desdes.push(desde)
      return texto.includes('<fim>')
    })
    expect(r).toEqual({ texto: '<html>aaa<fim>', bytes: 14, completo: true, truncado: false })
    expect(desdes).toEqual([0, 9])
    expect(registo.lidos).toBe(2)
    expect(registo.cancelado).toBe(true)
  })
  it('para nos 2 MB e marca truncado', async () => {
    const { fluxo, registo } = corpo(['123456', '789012', '345678'])
    const r = await lerCorpoAte(fluxo, () => false, 10)
    expect(r).toEqual({ texto: '1234567890', bytes: 10, completo: false, truncado: true })
    expect(registo.cancelado).toBe(true)
  })
  it('lê até ao fim quando nunca fica completo e descodifica UTF-8 partido entre pedaços', async () => {
    const bytes = cod.encode('Água €')
    const fluxo = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(bytes.slice(0, 1))
        c.enqueue(bytes.slice(1))
        c.close()
      },
    })
    expect(await lerCorpoAte(fluxo, () => false)).toEqual({
      texto: 'Água €',
      bytes: bytes.length,
      completo: false,
      truncado: false,
    })
  })
})

describe('pareceDesafio e blocosJsonLd', () => {
  it('reconhece uma página de desafio', () => {
    expect(pareceDesafio('<title>Just a moment...</title>')).toBe(true)
    expect(pareceDesafio('<div id="px-captcha"></div>')).toBe(true)
    expect(pareceDesafio('<title>Dior Sauvage</title>')).toBe(false)
  })
  it('devolve os blocos JSON-LD válidos e ignora os inválidos', () => {
    const html =
      '<script type="application/ld+json">{"@type":"Product","name":"A"}</script>' +
      "<script type='application/ld+json' id=x>{inválido</script>" +
      '<script type="text/javascript">{"@type":"Outro"}</script>' +
      '<SCRIPT TYPE="application/ld+json">[{"@type":"BreadcrumbList"}]</SCRIPT>'
    expect(blocosJsonLd(html)).toEqual([{ '@type': 'Product', name: 'A' }, [{ '@type': 'BreadcrumbList' }]])
  })
})
