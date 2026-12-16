// Contrato dos ficheiros em dados/ e do catálogo publicado para a app.
import * as z from 'zod'
import { eanBemFormado, eanValido } from './ean'

export const IdEsquema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: 'id inválido: só minúsculas, algarismos e hífenes' })
const Texto = z.string().trim().min(1, { error: 'texto vazio' })
const Url = z.url({ protocol: /^https?$/, error: 'URL inválido (tem de começar por https://)' })
const Data = z.iso.date({ error: 'data inválida (formato AAAA-MM-DD)' })
const DataHora = z.iso.datetime({ offset: true, error: 'data e hora inválidas (formato ISO 8601)' })
const Centimos = z.int({ error: 'tem de ser um número inteiro de cêntimos' }).positive()
const Disponibilidade = z.enum(['disponivel', 'esgotado', 'desconhecido'])

export const FonteEsquema = z.strictObject({
  url: Url,
  consultadaEm: Data,
  tipo: z.enum([
    'marca_oficial',
    'retalhista',
    'api_terceiros',
    'avaliacao_pessoal',
    'classificacao_propria',
    'outra',
  ]),
})

export const MarcaEsquema = z.strictObject({
  id: IdEsquema,
  nome: Texto,
  pais: Texto.optional(),
  site: Url.optional(),
})

export const LinhaEsquema = z.strictObject({ id: IdEsquema, marcaId: IdEsquema, nome: Texto })
export const FamiliaEsquema = z.strictObject({ id: IdEsquema, nome: Texto, descricao: Texto.optional() })
export const AcordeEsquema = z.strictObject({ id: IdEsquema, nome: Texto })
export const NotaEsquema = z.strictObject({
  id: IdEsquema,
  nome: Texto,
  acordeId: IdEsquema,
  sinonimos: z.array(Texto).default([]),
})

const EanEsquema = z
  .string()
  .refine(eanBemFormado, { error: (q) => `«ean» ${String(q.input)} tem de ter 8 ou 13 algarismos` })
  .refine((c) => !eanBemFormado(c) || eanValido(c), {
    error: (q) => `«ean» ${String(q.input)} tem o dígito de controlo errado`,
  })

export const FormatoEsquema = z.enum(['normal', 'recarga', 'recarregavel', 'coffret', 'tester', 'miniatura'])
export const ConcentracaoEsquema = z.enum([
  'extrait_de_parfum',
  'parfum',
  'eau_de_parfum',
  'eau_de_toilette',
  'eau_de_cologne',
  'eau_fraiche',
  'outra',
])

export const VarianteEsquema = z
  .strictObject({
    id: IdEsquema,
    volumeMl: z.number().positive().max(1000),
    formato: FormatoEsquema,
    ean: EanEsquema.optional(),
    /** Onde o EAN foi lido (página de uma loja ou da marca); obrigatório com `ean`. */
    eanFonte: FonteEsquema.optional(),
    fonte: FonteEsquema,
  })
  .superRefine((v, ctx) => {
    if (v.ean && !v.eanFonte) {
      ctx.addIssue({ code: 'custom', path: ['eanFonte'], message: 'um EAN tem de indicar onde foi lido' })
    }
    if (v.eanFonte && !v.ean) {
      ctx.addIssue({ code: 'custom', path: ['ean'], message: 'há fonte do EAN mas não há EAN' })
    }
  })

const NotasEsquema = z.strictObject({
  saida: z.array(IdEsquema),
  coracao: z.array(IdEsquema),
  fundo: z.array(IdEsquema),
  semPiramide: z.array(IdEsquema),
  fonte: FonteEsquema,
})

export const PerfumeEsquema = z
  .strictObject({
    id: IdEsquema,
    marcaId: IdEsquema,
    linhaId: IdEsquema.optional(),
    nome: Texto,
    concentracao: ConcentracaoEsquema,
    genero: z.enum(['masculino', 'feminino', 'unissexo']),
    estado: z.enum(['rascunho', 'verificado']),
    descricao: z.strictObject({ texto: Texto, fonte: FonteEsquema }).optional(),
    familia: z.strictObject({ id: IdEsquema, fonte: FonteEsquema }).optional(),
    anoLancamento: z.strictObject({ valor: z.int().min(1900).max(2100), fonte: FonteEsquema }).optional(),
    perfumistas: z.strictObject({ nomes: z.array(Texto).min(1), fonte: FonteEsquema }).optional(),
    notas: NotasEsquema.optional(),
    variantes: z.array(VarianteEsquema),
  })
  .superRefine((p, ctx) => {
    // A classificação própria (docs/CATALOGO.md) só serve para a família; os outros dados vêm de fontes externas.
    const outrasFontes: Array<[Array<string | number>, Fonte | undefined]> = [
      [['descricao', 'fonte'], p.descricao?.fonte],
      [['anoLancamento', 'fonte'], p.anoLancamento?.fonte],
      [['perfumistas', 'fonte'], p.perfumistas?.fonte],
      [['notas', 'fonte'], p.notas?.fonte],
      ...p.variantes.map((v, i): [Array<string | number>, Fonte] => [['variantes', i, 'fonte'], v.fonte]),
      ...p.variantes.map((v, i): [Array<string | number>, Fonte | undefined] => [
        ['variantes', i, 'eanFonte'],
        v.eanFonte,
      ]),
    ]
    for (const [caminho, f] of outrasFontes) {
      if (f?.tipo === 'classificacao_propria') {
        ctx.addIssue({ code: 'custom', path: caminho, message: 'a classificação própria só se usa na família' })
      }
    }
    if (p.estado !== 'verificado') return
    if (p.variantes.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['variantes'],
        message: 'um perfume verificado tem de ter pelo menos um tamanho',
      })
    }
    if (!p.descricao) {
      ctx.addIssue({ code: 'custom', path: ['descricao'], message: 'um perfume verificado tem de ter descrição' })
    }
    const n = p.notas
    if (!n || n.saida.length + n.coracao.length + n.fundo.length + n.semPiramide.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['notas'], message: 'um perfume verificado tem de ter pelo menos uma nota' })
    }
  })

export const LojaEsquema = z
  .strictObject({
    id: IdEsquema,
    nome: Texto,
    site: Url,
    pais: z.literal('PT'),
    moeda: z.literal('EUR'),
    conector: z.enum(['manual', 'pagina_produto']),
    ativa: z.boolean(),
    termos: z.strictObject({ url: Url, revistosEm: Data, resumo: Texto }).optional(),
    intervaloHoras: z.int().positive().default(24),
    atrasoMinimoSegundos: z.int().min(1).default(20),
    pausadaAte: DataHora.optional(),
    notaPortes: Texto.optional(),
  })
  .superRefine((l, ctx) => {
    if (l.conector === 'pagina_produto' && l.ativa && !l.termos) {
      ctx.addIssue({
        code: 'custom',
        path: ['termos'],
        message: 'uma loja com verificação automática ativa tem de ter os termos revistos',
      })
    }
  })

export const OfertaEsquema = z.strictObject({
  id: IdEsquema,
  varianteId: IdEsquema,
  lojaId: IdEsquema,
  url: Url,
  origem: z.enum(['automatica', 'manual']),
  confirmadaPor: z.enum(['ean', 'manual']).optional(),
})

export const EstadoOfertaEsquema = z.strictObject({
  ofertaId: IdEsquema,
  precoCentimos: Centimos.optional(),
  precoAnteriorCentimos: Centimos.optional(),
  disponibilidade: Disponibilidade,
  ultimaTentativaEm: DataHora.optional(),
  ultimaVerificacaoOkEm: DataHora.optional(),
  ultimoEstado: z
    .enum(['ok', 'erro_http', 'bloqueado', 'erro_leitura', 'variante_nao_confirmada', 'anomalia'])
    .optional(),
  ultimoErro: Texto.optional(),
  /** EAN lido na página na última verificação (normalizado para 13 algarismos). */
  eanLido: EanEsquema.optional(),
  /** Código HTTP da última resposta com erro. */
  codigoHttp: z.int().min(100).max(599).optional(),
})

export const PrecoManualEsquema = z.strictObject({
  ofertaId: IdEsquema,
  precoCentimos: Centimos,
  disponibilidade: Disponibilidade,
  registadoEm: DataHora,
  nota: Texto.optional(),
})

// --- Recolha automática: histórico, estado publicado e descoberta de páginas ---

/** Um período com o mesmo preço e a mesma disponibilidade, a partir de `desde`. */
export const EpisodioEsquema = z.strictObject({
  ofertaId: IdEsquema,
  desde: DataHora,
  precoCentimos: Centimos.optional(),
  disponibilidade: Disponibilidade,
})

const Contagem = z.int().min(0)
const ContagensLoja = { lojaId: IdEsquema, ok: Contagem, erros: Contagem, bloqueios: Contagem }

export const EstadoRecolhaEsquema = z.strictObject({
  publicadoEm: DataHora.optional(),
  cicloIniciadoEm: DataHora.optional(),
  cicloTerminadoEm: DataHora.optional(),
  lojas: z.array(
    z.strictObject({
      ...ContagensLoja,
      estado: z.enum(['ativa', 'pausada', 'revisao', 'manual']),
      pausadaAte: DataHora.optional(),
      ultimoErro: Texto.optional(),
    }),
  ),
})

export const ExecucaoEsquema = z.strictObject({
  cicloIniciadoEm: DataHora,
  publicadoEm: DataHora,
  paginas: Contagem,
  lojas: z.array(z.strictObject(ContagensLoja)),
})

/** Um tamanho tal como foi lido numa página de loja (antes de ser associado a uma variante). */
export const OfertaLidaEsquema = z.strictObject({
  nome: Texto.optional(),
  volumeMl: z.number().positive().optional(),
  formato: FormatoEsquema,
  concentracao: ConcentracaoEsquema.optional(),
  ean: EanEsquema.optional(),
  sku: Texto.optional(),
  url: Url.optional(),
  precoCentimos: Centimos.optional(),
  disponibilidade: Disponibilidade,
  /** Verdadeiro para o tamanho a que a ligação pedida corresponde. */
  daLigacao: z.boolean(),
})

export const CandidatoEsquema = z.strictObject({ perfumeId: IdEsquema, lojaId: IdEsquema, url: Url })

export const ResultadoDescobertaEsquema = z.strictObject({
  url: Url,
  lojaId: IdEsquema,
  perfumeId: IdEsquema,
  verificadoEm: DataHora,
  estado: z.enum(['ok', 'erro_http', 'bloqueado', 'erro_leitura', 'robots']),
  ofertas: z.array(OfertaLidaEsquema),
})

export type Fonte = z.infer<typeof FonteEsquema>
export type Marca = z.infer<typeof MarcaEsquema>
export type Linha = z.infer<typeof LinhaEsquema>
export type Familia = z.infer<typeof FamiliaEsquema>
export type Acorde = z.infer<typeof AcordeEsquema>
export type Nota = z.infer<typeof NotaEsquema>
export type Variante = z.infer<typeof VarianteEsquema>
export type Perfume = z.infer<typeof PerfumeEsquema>
export type Loja = z.infer<typeof LojaEsquema>
export type Oferta = z.infer<typeof OfertaEsquema>
export type EstadoOferta = z.infer<typeof EstadoOfertaEsquema>
export type PrecoManual = z.infer<typeof PrecoManualEsquema>
export type Formato = z.infer<typeof FormatoEsquema>
export type Concentracao = z.infer<typeof ConcentracaoEsquema>
export type Episodio = z.infer<typeof EpisodioEsquema>
export type EstadoRecolha = z.infer<typeof EstadoRecolhaEsquema>
export type Execucao = z.infer<typeof ExecucaoEsquema>
export type OfertaLida = z.infer<typeof OfertaLidaEsquema>
export type Candidato = z.infer<typeof CandidatoEsquema>
export type ResultadoDescoberta = z.infer<typeof ResultadoDescobertaEsquema>

/** Tudo o que está em dados/, já validado ficheiro a ficheiro. */
export interface DadosFonte {
  marcas: Marca[]
  linhas: Linha[]
  familias: Familia[]
  acordes: Acorde[]
  notas: Nota[]
  perfumes: Array<{ ficheiro: string; perfume: Perfume }>
  lojas: Loja[]
  ofertas: Oferta[]
  precosAtuais: EstadoOferta[]
  precosManuais: PrecoManual[]
  historico: Episodio[]
  execucoes: Execucao[]
  recolha: EstadoRecolha
  candidatos: Candidato[]
  resultadosDescoberta: ResultadoDescoberta[]
}

export interface Problema {
  ficheiro: string
  mensagem: string
}

/** Caminhos dos ficheiros, relativos à pasta dados/. */
export const FICHEIROS = {
  marcas: 'catalogo/marcas.json',
  linhas: 'catalogo/linhas.json',
  familias: 'catalogo/familias.json',
  acordes: 'catalogo/acordes.json',
  notas: 'catalogo/notas.json',
  lojas: 'lojas.json',
  ofertas: 'ofertas.json',
  precosAtuais: 'precos/atual.json',
  precosManuais: 'precos/manuais.json',
  recolha: 'precos/recolha.json',
  candidatos: 'descoberta/candidatos.json',
  resultadosDescoberta: 'descoberta/resultado.json',
} as const
export const PASTA_PERFUMES = 'catalogo/perfumes'
/** Episódios de preço, um ficheiro `AAAA-MM.jsonl` por mês (pequeno, para caber no CPU do serviço). */
export const PASTA_HISTORICO = 'precos/historico'
/** Resumo de cada publicação automática, um ficheiro `AAAA-MM.jsonl` por mês. */
export const PASTA_EXECUCOES = 'execucoes'

export function caminhoPerfume(p: Pick<Perfume, 'marcaId' | 'id'>): string {
  return `${PASTA_PERFUMES}/${p.marcaId}/${p.id}.json`
}

/** Converte os erros do Zod em problemas com o ficheiro e o caminho do campo (p. ex. `variantes[0].ean`). */
export function problemasDoEsquema(ficheiro: string, erro: z.ZodError): Problema[] {
  return erro.issues.map((q) => {
    const campo = q.path
      .map((parte, i) => (typeof parte === 'number' ? `[${parte}]` : `${i === 0 ? '' : '.'}${String(parte)}`))
      .join('')
    return { ficheiro, mensagem: campo ? `${campo}: ${q.message}` : q.message }
  })
}

// --- Catálogo publicado (o que a app descarrega) ---

export const VERSAO_CATALOGO = 2

export const CatalogoPublicadoEsquema = z.strictObject({
  versao: z.literal(VERSAO_CATALOGO),
  geradoEm: DataHora,
  marcas: z.array(MarcaEsquema),
  linhas: z.array(LinhaEsquema),
  familias: z.array(FamiliaEsquema),
  acordes: z.array(AcordeEsquema),
  notas: z.array(NotaEsquema),
  perfumes: z.array(PerfumeEsquema),
  lojas: z.array(LojaEsquema),
  ofertas: z.array(OfertaEsquema),
  precosAtuais: z.array(EstadoOfertaEsquema),
  precosManuais: z.array(PrecoManualEsquema),
  historicoPrecos: z.array(EpisodioEsquema),
  recolha: EstadoRecolhaEsquema,
})

export type CatalogoPublicado = z.infer<typeof CatalogoPublicadoEsquema>
