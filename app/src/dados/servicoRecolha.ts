// Pedidos de atualização manual ao serviço de recolha (Cloudflare Worker). A chave fica só neste
// aparelho e só serve para pedir atualizações: não dá acesso a mais nada.
import { formatarHora } from '@core/formatacao'

/** Endereço do serviço de recolha (não é segredo). Fica definido na Tarefa 12, depois de o Worker existir. */
export const ENDERECO_RECOLHA: string | undefined = undefined

const CHAVE = 'pa.chaveAtualizacao'

export function lerChave(): string | undefined {
  try {
    return localStorage.getItem(CHAVE) ?? undefined
  } catch {
    return undefined
  }
}

export function guardarChave(chave: string): void {
  const limpa = chave.trim()
  if (limpa) localStorage.setItem(CHAVE, limpa)
}

export function esquecerChave(): void {
  localStorage.removeItem(CHAVE)
}

export type RespostaAtualizacao =
  | { tipo: 'aceite'; ofertas: number }
  | { tipo: 'cedo'; tentarDepoisDe: string }
  | { tipo: 'chave' }
  | { tipo: 'sem_servico' }
  | { tipo: 'erro' }

/** Onde e como contactar o serviço; os testes passam um endereço e um `buscar` falsos. */
export interface ServicoRecolha {
  endereco?: string
  buscar?: typeof fetch
}

export async function pedirAtualizacao(
  perfumeId?: string,
  buscar: typeof fetch = (...a) => fetch(...a),
  endereco: string | undefined = ENDERECO_RECOLHA,
): Promise<RespostaAtualizacao> {
  if (!endereco) return { tipo: 'sem_servico' }
  const chave = lerChave()
  if (!chave) return { tipo: 'chave' }
  try {
    const url = new URL('/atualizar', endereco)
    if (perfumeId) url.searchParams.set('perfume', perfumeId)
    const r = await buscar(url.toString(), { method: 'POST', headers: { Authorization: `Bearer ${chave}` } })
    if (r.status === 401) return { tipo: 'chave' }
    const corpo = (await r.json().catch(() => ({}))) as { ofertas?: unknown; tentarDepoisDe?: unknown }
    if (r.status === 202) return { tipo: 'aceite', ofertas: typeof corpo.ofertas === 'number' ? corpo.ofertas : 0 }
    if (r.status === 429 && typeof corpo.tentarDepoisDe === 'string') return { tipo: 'cedo', tentarDepoisDe: corpo.tentarDepoisDe }
    return { tipo: 'erro' }
  } catch {
    return { tipo: 'erro' }
  }
}

/** O texto mostrado depois de um pedido, na Gestão (geral) ou na ficha (um perfume). */
export function mensagemDaAtualizacao(r: RespostaAtualizacao, umPerfume: boolean): string {
  switch (r.tipo) {
    case 'aceite':
      return `Pedido aceite: ${r.ofertas} ${r.ofertas === 1 ? 'preço' : 'preços'} a verificar. A atualização demora ${umPerfume ? 'poucos minutos' : '1 a 2 horas'}.`
    case 'cedo':
      return `Já foi pedida uma atualização. Pode pedir outra depois das ${formatarHora(r.tentarDepoisDe)}.`
    case 'chave':
      return 'A chave não está certa.'
    case 'sem_servico':
      return 'O serviço de recolha ainda não está configurado.'
    case 'erro':
      return 'Não foi possível contactar o serviço de recolha. Tente mais tarde.'
  }
}
