import type { NomeIcone } from './componentes/Icones'

export interface Secao {
  rota: string
  rotulo: string
  icone: NomeIcone
}

/** As cinco secções da navegação principal, pela ordem em que aparecem. */
export const SECOES: ReadonlyArray<Secao> = [
  { rota: '/', rotulo: 'Início', icone: 'inicio' },
  { rota: '/explorar', rotulo: 'Explorar', icone: 'explorar' },
  { rota: '/comparar', rotulo: 'Comparar', icone: 'comparar' },
  { rota: '/favoritos', rotulo: 'Favoritos', icone: 'favoritos' },
  { rota: '/colecao', rotulo: 'Coleção', icone: 'colecao' },
]
