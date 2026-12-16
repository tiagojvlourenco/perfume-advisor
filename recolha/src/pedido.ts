// Pedido de uma página de loja: identificação honesta, sem cookies, sem seguir redirecionamentos
// sozinho (no máximo 3), 20 s no total e leitura aos pedaços até ter os dados ou chegar aos 2 MB.
import { lerCorpoAte, pareceDesafio } from '../../core/precos/leitura'
import type { LeitorLoja } from '../../core/precos/tipos'

export const AGENTE = 'PerfumeAdvisor/1.0 (verificação diária de preços para uso pessoal)'
const MAX_REDIRECIONAMENTOS = 3
const pareceHtml = (texto: string) => /<(!doctype|html|head|body|script|title|div)\b/i.test(texto.slice(0, 4096))

export type ResultadoPedido =
  | { tipo: 'pagina'; texto: string; bytes: number; completo: boolean }
  | { tipo: 'http'; codigo: number }
  | { tipo: 'bloqueio'; codigo?: number }
  | { tipo: 'falha_rede'; mensagem: string }

export async function pedirPagina(
  url: string,
  leitor: LeitorLoja | undefined,
  buscar: typeof fetch = (...a) => fetch(...a),
): Promise<ResultadoPedido> {
  const sinal = AbortSignal.timeout(20_000)
  let atual = url
  try {
    for (let saltos = 0; ; saltos++) {
      const r = await buscar(atual, {
        headers: { 'User-Agent': AGENTE, 'Accept-Language': 'pt-PT', Accept: 'text/html,application/xhtml+xml,text/plain' },
        redirect: 'manual',
        signal: sinal,
      })
      if (r.status >= 300 && r.status < 400) {
        await r.body?.cancel()
        const destino = r.headers.get('location')
        if (!destino) return { tipo: 'http', codigo: r.status }
        // 310 («demasiados redirecionamentos») não é um código HTTP real: marca a desistência.
        if (saltos >= MAX_REDIRECIONAMENTOS) return { tipo: 'http', codigo: 310 }
        atual = new URL(destino, atual).toString()
        continue
      }
      if (r.status === 403 || r.status === 429) {
        await r.body?.cancel()
        return { tipo: 'bloqueio', codigo: r.status }
      }
      if (r.status !== 200) {
        await r.body?.cancel()
        return { tipo: 'http', codigo: r.status }
      }
      if (!r.body) return { tipo: 'pagina', texto: '', bytes: 0, completo: false }
      const lido = await lerCorpoAte(r.body, leitor ? (t, d) => leitor.completo(t, d) : () => false)
      // Uma página de desafio (HTML) sem os dados é um bloqueio; a palavra «captcha» numa página com os
      // dados, ou num robots.txt em texto simples, não é.
      if (!lido.completo && pareceHtml(lido.texto) && pareceDesafio(lido.texto)) return { tipo: 'bloqueio' }
      return { tipo: 'pagina', texto: lido.texto, bytes: lido.bytes, completo: lido.completo }
    }
  } catch (e) {
    const tempo = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
    return { tipo: 'falha_rede', mensagem: tempo ? 'tempo esgotado (20 s)' : e instanceof Error ? e.message : String(e) }
  }
}
