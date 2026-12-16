// Leitores das páginas de produto, um por loja; as chaves são os `id` de dados/lojas.json.
import type { LeitorLoja } from '../tipos'
import { douglas } from './douglas'
import { notino } from './notino'
import { perfumesCompanhia } from './perfumes-companhia'
import { primor } from './primor'

export const LEITORES: Record<string, LeitorLoja> = {
  primor,
  notino,
  'perfumes-companhia': perfumesCompanhia,
  douglas,
}
