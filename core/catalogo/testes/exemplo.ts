// Catálogo de EXEMPLO, só para testes (unidade e ponta a ponta). Notas, tamanhos e fontes são
// fictícios e nunca são publicados nem apresentados como reais.
import { construirCatalogo } from '../../dados/catalogo'
import type { CatalogoPublicado, DadosFonte, Fonte, Perfume } from '../../dados/esquemas'

const fonte: Fonte = { url: 'https://exemplo.pt/fonte', consultadaEm: '2026-12-13', tipo: 'outra' }

function perfume(
  p: Pick<Perfume, 'id' | 'marcaId' | 'nome' | 'concentracao' | 'genero'> &
    Partial<Perfume> & { notasSemPiramide?: string[]; saida?: string[]; coracao?: string[]; fundo?: string[] },
): Perfume {
  const { notasSemPiramide = [], saida = [], coracao = [], fundo = [], ...resto } = p
  return {
    estado: 'verificado',
    descricao: { texto: `Resumo de exemplo de ${p.nome}.`, fonte },
    notas: { saida, coracao, fundo, semPiramide: notasSemPiramide, fonte },
    variantes: [{ id: `${p.id}-100`, volumeMl: 100, formato: 'normal', fonte }],
    ...resto,
  }
}

export function dadosExemploCatalogo(): DadosFonte {
  const perfumes: Perfume[] = [
    perfume({ id: 'dior-sauvage-edt', marcaId: 'dior', linhaId: 'sauvage', nome: 'Sauvage', concentracao: 'eau_de_toilette', genero: 'masculino', familia: { id: 'aromatica', fonte }, saida: ['bergamota'], fundo: ['ambroxan'] }),
    perfume({ id: 'dior-sauvage-edp', marcaId: 'dior', linhaId: 'sauvage', nome: 'Sauvage', concentracao: 'eau_de_parfum', genero: 'masculino', familia: { id: 'amadeirada', fonte }, saida: ['bergamota'], coracao: ['lavanda'], fundo: ['baunilha'] }),
    perfume({ id: 'chanel-bleu-de-chanel-edp', marcaId: 'chanel', nome: 'Bleu de Chanel', concentracao: 'eau_de_parfum', genero: 'masculino', familia: { id: 'amadeirada', fonte }, notasSemPiramide: ['cedro', 'sandalo'] }),
    perfume({ id: 'dior-jadore-edp', marcaId: 'dior', nome: 'J’adore', concentracao: 'eau_de_parfum', genero: 'feminino', familia: { id: 'floral', fonte }, notasSemPiramide: ['jasmim', 'rosa'] }),
    perfume({ id: 'chanel-n5-edp', marcaId: 'chanel', nome: 'N°5', concentracao: 'eau_de_parfum', genero: 'feminino', familia: { id: 'floral', fonte }, notasSemPiramide: ['rosa'] }),
    perfume({ id: 'armani-si-edp', marcaId: 'armani', nome: 'Sì', concentracao: 'eau_de_parfum', genero: 'feminino', notasSemPiramide: ['cassis', 'baunilha'] }),
    perfume({ id: 'lancome-idole-edp', marcaId: 'lancome', nome: 'Idôle', concentracao: 'eau_de_parfum', genero: 'feminino', familia: { id: 'floral', fonte }, notasSemPiramide: ['rosa', 'jasmim'] }),
    perfume({ id: 'acqua-di-parma-colonia-edc', marcaId: 'acqua-di-parma', nome: 'Colonia', concentracao: 'eau_de_cologne', genero: 'unissexo', familia: { id: 'citrica', fonte }, saida: ['bergamota', 'limao'], fundo: ['bergamota'] }),
    perfume({ id: 'tom-ford-oud-wood-edp', marcaId: 'tom-ford', nome: 'Oud Wood', concentracao: 'eau_de_parfum', genero: 'unissexo', familia: { id: 'amadeirada', fonte }, notasSemPiramide: ['oud'] }),
    perfume({ id: 'marca-teste-savage-edt', marcaId: 'marca-teste', nome: 'Savage', concentracao: 'eau_de_toilette', genero: 'masculino', notasSemPiramide: ['cedro'] }),
    perfume({ id: 'marca-teste-out-loud-edt', marcaId: 'marca-teste', nome: 'Out Loud', concentracao: 'eau_de_toilette', genero: 'unissexo', notasSemPiramide: ['limao'] }),
  ]
  return {
    marcas: [
      { id: 'acqua-di-parma', nome: 'Acqua di Parma' },
      { id: 'armani', nome: 'Armani' },
      { id: 'chanel', nome: 'Chanel' },
      { id: 'dior', nome: 'Dior' },
      { id: 'lancome', nome: 'Lancôme' },
      { id: 'marca-teste', nome: 'Marca Teste' },
      { id: 'tom-ford', nome: 'Tom Ford' },
    ],
    linhas: [{ id: 'sauvage', marcaId: 'dior', nome: 'Sauvage' }],
    familias: [
      { id: 'citrica', nome: 'Cítrica' },
      { id: 'aromatica', nome: 'Aromática' },
      { id: 'floral', nome: 'Floral' },
      { id: 'amadeirada', nome: 'Amadeirada' },
    ],
    acordes: [
      { id: 'citrico', nome: 'Cítricos' },
      { id: 'aromatico', nome: 'Aromáticos' },
      { id: 'floral', nome: 'Florais' },
      { id: 'frutado', nome: 'Frutados' },
      { id: 'amadeirado', nome: 'Amadeirados' },
      { id: 'ambarado', nome: 'Ambarados' },
      { id: 'gourmand', nome: 'Gourmand' },
    ],
    notas: [
      { id: 'bergamota', nome: 'Bergamota', acordeId: 'citrico', sinonimos: ['bergamote'] },
      { id: 'limao', nome: 'Limão', acordeId: 'citrico', sinonimos: [] },
      { id: 'lavanda', nome: 'Lavanda', acordeId: 'aromatico', sinonimos: [] },
      { id: 'jasmim', nome: 'Jasmim', acordeId: 'floral', sinonimos: [] },
      { id: 'rosa', nome: 'Rosa', acordeId: 'floral', sinonimos: [] },
      { id: 'cassis', nome: 'Cassis', acordeId: 'frutado', sinonimos: [] },
      { id: 'cedro', nome: 'Cedro', acordeId: 'amadeirado', sinonimos: [] },
      { id: 'sandalo', nome: 'Sândalo', acordeId: 'amadeirado', sinonimos: [] },
      { id: 'oud', nome: 'Oud', acordeId: 'amadeirado', sinonimos: [] },
      { id: 'ambroxan', nome: 'Ambroxan', acordeId: 'ambarado', sinonimos: [] },
      { id: 'baunilha', nome: 'Baunilha', acordeId: 'gourmand', sinonimos: [] },
    ],
    perfumes: perfumes.map((p) => ({ ficheiro: `catalogo/perfumes/${p.marcaId}/${p.id}.json`, perfume: p })),
    lojas: [],
    ofertas: [],
    precosAtuais: [],
    precosManuais: [],
    historico: [],
    execucoes: [],
    recolha: { lojas: [] },
    candidatos: [],
    resultadosDescoberta: [],
  }
}

export function catalogoExemplo(): CatalogoPublicado {
  return construirCatalogo(dadosExemploCatalogo(), new Date('2026-12-13T08:00:00.000Z'))
}
