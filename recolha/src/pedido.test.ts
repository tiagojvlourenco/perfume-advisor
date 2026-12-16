import { describe, expect, it } from 'vitest'
import type { LeitorLoja } from '../../core/precos/tipos'
import { pedirPagina } from './pedido'

const leitor: LeitorLoja = {
  lojaId: 'x',
  completo: (texto) => texto.includes('</script>'),
  ler: () => [],
}

function buscarFalso(respostas: Array<Response | Error>) {
  const chamadas: Array<{ url: string; init?: RequestInit }> = []
  const buscar = (async (url: string, init?: RequestInit) => {
    chamadas.push({ url, init })
    const r = respostas.shift()
    if (!r) throw new Error('pedido a mais')
    if (r instanceof Error) throw r
    return r
  }) as typeof fetch
  return { buscar, chamadas }
}

const redir = (para: string, status = 301) => new Response(null, { status, headers: { location: para } })
const PAGINA = '<html><script type="application/ld+json">{"@type":"Product"}</script></html>'

describe('pedirPagina', () => {
  it('segue dois redirecionamentos e lê a página até ter os dados', async () => {
    const { buscar, chamadas } = buscarFalso([redir('/b'), redir('https://www.loja.exemplo/c', 302), new Response(PAGINA)])
    const r = await pedirPagina('https://loja.exemplo/a', leitor, buscar)
    expect(r).toMatchObject({ tipo: 'pagina', completo: true })
    expect(chamadas.map((c) => c.url)).toEqual(['https://loja.exemplo/a', 'https://loja.exemplo/b', 'https://www.loja.exemplo/c'])
  })

  it('ao 4.º redirecionamento desiste com o código 310', async () => {
    const { buscar, chamadas } = buscarFalso([redir('/1'), redir('/2'), redir('/3'), redir('/4')])
    expect(await pedirPagina('https://loja.exemplo/a', leitor, buscar)).toEqual({ tipo: 'http', codigo: 310 })
    expect(chamadas).toHaveLength(4)
  })

  it('403 e 429 são bloqueios', async () => {
    for (const status of [403, 429]) {
      const { buscar } = buscarFalso([new Response('', { status })])
      expect(await pedirPagina('https://loja.exemplo/a', leitor, buscar)).toEqual({ tipo: 'bloqueio', codigo: status })
    }
  })

  it('404 e 503 são erros HTTP', async () => {
    for (const status of [404, 503]) {
      const { buscar } = buscarFalso([new Response('', { status })])
      expect(await pedirPagina('https://loja.exemplo/a', leitor, buscar)).toEqual({ tipo: 'http', codigo: status })
    }
  })

  it('uma página de desafio sem os dados é um bloqueio', async () => {
    const { buscar } = buscarFalso([new Response('<html><title>Just a moment...</title></html>')])
    expect(await pedirPagina('https://loja.exemplo/a', leitor, buscar)).toEqual({ tipo: 'bloqueio' })
  })

  it('uma página com a palavra captcha mas com os dados é lida normalmente', async () => {
    const { buscar } = buscarFalso([new Response(`<html>{"captchaAtivo":false}${PAGINA}`)])
    expect(await pedirPagina('https://loja.exemplo/a', leitor, buscar)).toMatchObject({ tipo: 'pagina', completo: true })
  })

  it('tempo esgotado ou falha de rede dão falha_rede', async () => {
    const { buscar } = buscarFalso([new DOMException('The operation was aborted due to timeout', 'TimeoutError')])
    expect(await pedirPagina('https://loja.exemplo/a', leitor, buscar)).toEqual({ tipo: 'falha_rede', mensagem: 'tempo esgotado (20 s)' })
    const { buscar: b2 } = buscarFalso([new TypeError('Network connection lost.')])
    expect(await pedirPagina('https://loja.exemplo/a', leitor, b2)).toEqual({ tipo: 'falha_rede', mensagem: 'Network connection lost.' })
  })

  it('identifica-se de forma honesta, pede português, não segue redirecionamentos sozinho e tem limite de tempo', async () => {
    const { buscar, chamadas } = buscarFalso([new Response(PAGINA)])
    await pedirPagina('https://loja.exemplo/a', leitor, buscar)
    const init = chamadas[0]!.init!
    const cab = new Headers(init.headers)
    expect(cab.get('user-agent')).toBe('PerfumeAdvisor/1.0 (verificação diária de preços para uso pessoal)')
    expect(cab.get('accept-language')).toBe('pt-PT')
    expect(cab.get('cookie')).toBeNull()
    expect(init.redirect).toBe('manual')
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('sem leitor (robots.txt) lê o corpo inteiro', async () => {
    const { buscar } = buscarFalso([new Response('User-agent: *\nDisallow: /conta\n')])
    expect(await pedirPagina('https://loja.exemplo/robots.txt', undefined, buscar)).toEqual({
      tipo: 'pagina',
      texto: 'User-agent: *\nDisallow: /conta\n',
      bytes: 31,
      completo: false,
    })
  })

  it('um robots.txt em texto simples que fala de captcha não é um desafio', async () => {
    const texto = 'User-agent: *\nDisallow: /captcha\nDisallow: /access denied\n'
    const { buscar } = buscarFalso([new Response(texto)])
    expect(await pedirPagina('https://loja.exemplo/robots.txt', undefined, buscar)).toMatchObject({ tipo: 'pagina', texto })
  })

  it('sem leitor, uma página de desafio também é um bloqueio', async () => {
    const { buscar } = buscarFalso([new Response('<html>Just a moment...</html>')])
    expect(await pedirPagina('https://loja.exemplo/robots.txt', undefined, buscar)).toEqual({ tipo: 'bloqueio' })
  })
})
