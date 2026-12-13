import { CatalogoPublicadoEsquema, type CatalogoPublicado } from '@core/dados/esquemas'
import type { Armazem } from './armazem'

export type MotivoCopia = 'sem_ligacao' | 'dados_invalidos'

export type ResultadoCarga =
  | { origem: 'rede'; catalogo: CatalogoPublicado; obtidoEm: string }
  | { origem: 'copia'; catalogo: CatalogoPublicado; obtidoEm: string; motivo: MotivoCopia }
  | { origem: 'nenhuma'; motivo: MotivoCopia }

interface Opcoes {
  url: string
  armazem: Armazem
  buscar?: typeof fetch
  agora?: () => Date
}

/**
 * Obtém o catálogo publicado. Só um ficheiro válido (e da versão que esta app conhece)
 * substitui a cópia guardada; em qualquer outro caso usa-se a cópia, sem a alterar.
 */
export async function carregarCatalogo({
  url,
  armazem,
  buscar = fetch,
  agora = () => new Date(),
}: Opcoes): Promise<ResultadoCarga> {
  let motivo: MotivoCopia
  try {
    const resposta = await buscar(url, { cache: 'no-store' })
    if (!resposta.ok) {
      motivo = 'sem_ligacao'
    } else {
      const json: unknown = await resposta.json().catch(() => undefined)
      const r = CatalogoPublicadoEsquema.safeParse(json)
      if (r.success) {
        const copia = { catalogo: r.data, obtidoEm: agora().toISOString() }
        await armazem.guardar(copia).catch(() => {
          // Sem armazenamento no aparelho: os dados valem só nesta sessão.
        })
        return { origem: 'rede', ...copia }
      }
      motivo = 'dados_invalidos'
    }
  } catch {
    motivo = 'sem_ligacao'
  }

  const copia = await armazem.ler().catch(() => undefined)
  // Uma cópia de uma versão anterior da app pode já não cumprir o formato atual.
  const valida = copia && CatalogoPublicadoEsquema.safeParse(copia.catalogo).success
  return valida ? { origem: 'copia', catalogo: copia.catalogo, obtidoEm: copia.obtidoEm, motivo } : { origem: 'nenhuma', motivo }
}
