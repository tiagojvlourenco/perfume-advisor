// Nomes que a app mostra para os valores codificados do contrato de dados.
import type { Fonte, Perfume } from '../dados/esquemas'

export const ROTULO_CONCENTRACAO: Record<Perfume['concentracao'], string> = {
  extrait_de_parfum: 'Extrait de Parfum',
  parfum: 'Parfum',
  eau_de_parfum: 'Eau de Parfum',
  eau_de_toilette: 'Eau de Toilette',
  eau_de_cologne: 'Eau de Cologne',
  eau_fraiche: 'Eau Fraîche',
  outra: 'Outra',
}

/** Abreviaturas usadas nas lojas e na pesquisa («sauvage edp»). */
export const ABREVIATURA_CONCENTRACAO: Record<Perfume['concentracao'], string | undefined> = {
  extrait_de_parfum: 'extrait',
  parfum: undefined,
  eau_de_parfum: 'EDP',
  eau_de_toilette: 'EDT',
  eau_de_cologne: 'EDC',
  eau_fraiche: undefined,
  outra: undefined,
}

export const ROTULO_GENERO: Record<Perfume['genero'], string> = {
  masculino: 'Masculino',
  feminino: 'Feminino',
  unissexo: 'Unissexo',
}

export const ROTULO_FONTE: Record<Fonte['tipo'], string> = {
  marca_oficial: 'Site oficial da marca',
  retalhista: 'Perfumaria',
  api_terceiros: 'Serviço de terceiros',
  avaliacao_pessoal: 'Avaliação pessoal',
  classificacao_propria: 'Classificação do Perfume Advisor',
  outra: 'Outra fonte',
}

/** Formato do frasco; o normal não se escreve. */
export const ROTULO_FORMATO: Record<Perfume['variantes'][number]['formato'], string | undefined> = {
  normal: undefined,
  recarga: 'recarga',
  recarregavel: 'recarregável',
  coffret: 'coffret',
  tester: 'tester',
  miniatura: 'miniatura',
}
