import type { NomeIcone } from './componentes/Icones'

export interface Secao {
  rota: string
  rotulo: string
  icone: NomeIcone
  /** Outra rota em que a secção também fica ativa (a ficha de um perfume pertence a Explorar). */
  tambem?: string
}

/** As cinco secções da navegação principal, pela ordem em que aparecem. */
export const SECOES: ReadonlyArray<Secao> = [
  { rota: '/', rotulo: 'Início', icone: 'inicio' },
  { rota: '/explorar', rotulo: 'Explorar', icone: 'explorar', tambem: '/perfume/:id' },
  { rota: '/comparar', rotulo: 'Comparar', icone: 'comparar' },
  { rota: '/favoritos', rotulo: 'Favoritos', icone: 'favoritos' },
  { rota: '/colecao', rotulo: 'Coleção', icone: 'colecao' },
]
