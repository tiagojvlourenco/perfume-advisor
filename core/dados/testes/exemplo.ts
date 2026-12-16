// Dados de EXEMPLO, só para testes. Nunca são publicados nem apresentados como reais.
import type { DadosFonte, Perfume } from '../esquemas'

const fonte = { url: 'https://exemplo.pt/fonte', consultadaEm: '2026-12-13', tipo: 'outra' } as const

export function perfumeExemplo(alteracoes: Partial<Perfume> = {}): Perfume {
  return {
    id: 'marca-a-perfume-1-edp',
    marcaId: 'marca-a',
    linhaId: 'perfume-1',
    nome: 'Perfume 1',
    concentracao: 'eau_de_parfum',
    genero: 'masculino',
    estado: 'verificado',
    descricao: { texto: 'Resumo de teste.', fonte },
    notas: { saida: ['bergamota'], coracao: [], fundo: ['ambroxan'], semPiramide: [], fonte },
    variantes: [
      { id: 'marca-a-perfume-1-edp-100', volumeMl: 100, formato: 'normal', ean: '3348901250153', eanFonte: fonte, fonte },
    ],
    ...alteracoes,
  }
}

export function dadosExemplo(): DadosFonte {
  return {
    marcas: [{ id: 'marca-a', nome: 'Marca A' }],
    linhas: [{ id: 'perfume-1', marcaId: 'marca-a', nome: 'Perfume 1' }],
    familias: [{ id: 'aromatica', nome: 'Aromática' }],
    acordes: [{ id: 'citrico', nome: 'Cítrico' }, { id: 'ambarado', nome: 'Ambarado' }],
    notas: [
      { id: 'bergamota', nome: 'Bergamota', acordeId: 'citrico', sinonimos: [] },
      { id: 'ambroxan', nome: 'Ambroxan', acordeId: 'ambarado', sinonimos: [] },
    ],
    perfumes: [{ ficheiro: 'catalogo/perfumes/marca-a/marca-a-perfume-1-edp.json', perfume: perfumeExemplo() }],
    lojas: [
      { id: 'loja-a', nome: 'Loja A', site: 'https://loja-a.exemplo', pais: 'PT', moeda: 'EUR', conector: 'manual', ativa: true, intervaloHoras: 24, atrasoMinimoSegundos: 20 },
    ],
    ofertas: [
      { id: 'loja-a-marca-a-perfume-1-edp-100', varianteId: 'marca-a-perfume-1-edp-100', lojaId: 'loja-a', url: 'https://loja-a.exemplo/p/1', origem: 'manual', confirmadaPor: 'manual' },
    ],
    precosAtuais: [
      { ofertaId: 'loja-a-marca-a-perfume-1-edp-100', precoCentimos: 9990, disponibilidade: 'disponivel', ultimaVerificacaoOkEm: '2026-12-13T09:12:00.000Z', ultimoEstado: 'ok' },
    ],
    precosManuais: [
      { ofertaId: 'loja-a-marca-a-perfume-1-edp-100', precoCentimos: 9990, disponibilidade: 'disponivel', registadoEm: '2026-12-13T09:12:00.000Z' },
    ],
    historico: [],
    execucoes: [],
    recolha: { lojas: [] },
    candidatos: [],
    resultadosDescoberta: [],
  }
}
