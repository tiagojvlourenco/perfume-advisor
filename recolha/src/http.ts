// Pedidos de atualização manual vindos da app (Gestão e ficha). Só do endereço do site e com a chave
// secreta; a chave só serve para isto. Geral: no máximo uma vez por hora; por perfume: de 5 em 5 minutos.
import type { Ambiente } from './ambiente'
import type { ArmazemRecolha } from './armazem'

export interface DependenciasHttp {
  armazem: ArmazemRecolha
  ambiente: Pick<Ambiente, 'ORIGEM_SITE' | 'CHAVE_ATUALIZACAO'>
}

const ESPERA_GERAL = 60 * 60_000
const ESPERA_PERFUME = 5 * 60_000

const resumo = async (texto: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)))

/** Compara a chave em tempo constante (resumos SHA-256 do mesmo tamanho). Sem chave configurada, nunca aceita. */
async function chaveCerta(autorizacao: string | null, chave: string): Promise<boolean> {
  const dada = /^Bearer (.+)$/.exec(autorizacao ?? '')?.[1]
  if (!chave || !dada) return false
  const [a, b] = await Promise.all([resumo(dada), resumo(chave)])
  let diferenca = 0
  for (let i = 0; i < a.length; i++) diferenca |= a[i]! ^ b[i]!
  return diferenca === 0
}

export async function tratarPedido(pedido: Request, dep: DependenciasHttp, agora: Date): Promise<Response> {
  const { ORIGEM_SITE, CHAVE_ATUALIZACAO } = dep.ambiente
  const url = new URL(pedido.url)
  const cors = { 'Access-Control-Allow-Origin': ORIGEM_SITE, Vary: 'Origin' }
  if (url.pathname !== '/atualizar') return new Response('Não encontrado', { status: 404 })
  if (pedido.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...cors, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Authorization', 'Access-Control-Max-Age': '86400' },
    })
  }
  if (pedido.method !== 'POST') return new Response('Não encontrado', { status: 404 })

  const responder = (status: number, corpo: unknown) => Response.json(corpo, { status, headers: cors })
  if (pedido.headers.get('Origin') !== ORIGEM_SITE) return responder(403, { erro: 'origem' })
  if (!(await chaveCerta(pedido.headers.get('Authorization'), CHAVE_ATUALIZACAO))) return responder(401, { erro: 'chave' })

  const perfumeId = url.searchParams.get('perfume') ?? undefined
  const controlo = await dep.armazem.lerControlo()
  const anterior = perfumeId ? controlo.pedidoManualPerfumeEm?.[perfumeId] : controlo.pedidoManualEm
  const espera = perfumeId ? ESPERA_PERFUME : ESPERA_GERAL
  if (anterior && agora.getTime() - Date.parse(anterior) < espera) {
    return responder(429, { erro: 'cedo', tentarDepoisDe: new Date(Date.parse(anterior) + espera).toISOString() })
  }
  const ofertas = await dep.armazem.contarOfertas(perfumeId)
  if (perfumeId && ofertas === 0) return responder(400, { erro: 'perfume' })
  await dep.armazem.marcarPedidoManual(agora, perfumeId)
  return responder(202, { aceite: true, ofertas })
}
