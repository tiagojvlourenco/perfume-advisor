// Tipos partilhados pelos leitores das lojas (sem Zod em tempo de execução).
export type { OfertaLida } from '../dados/esquemas'
import type { OfertaLida } from '../dados/esquemas'

export interface LeitorLoja {
  lojaId: string
  /** Verdadeiro quando o texto lido até agora já tem todos os dados; `desde` é o início do último pedaço. */
  completo(texto: string, desde: number): boolean
  /** Tamanhos lidos na página; `undefined` quando a página não tem os dados esperados. */
  ler(texto: string, url: string): OfertaLida[] | undefined
}
