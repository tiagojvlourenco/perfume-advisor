import { readdir, readFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import * as z from 'zod'
import {
  AcordeEsquema,
  EstadoOfertaEsquema,
  FamiliaEsquema,
  FICHEIROS,
  LinhaEsquema,
  LojaEsquema,
  MarcaEsquema,
  NotaEsquema,
  OfertaEsquema,
  PASTA_PERFUMES,
  PerfumeEsquema,
  PrecoManualEsquema,
  problemasDoEsquema,
  type DadosFonte,
  type Problema,
} from '../../core/dados/esquemas'
import { verificarIntegridade } from '../../core/dados/integridade'

export const PASTA_DADOS = resolve(import.meta.dirname, '../../dados')

// Mensagens do Zod em português para os erros que não têm mensagem própria.
const erroPt = z.locales.pt().localeError

/** Lê e valida todos os ficheiros de `dir`. Só devolve `dados` se todos passarem no esquema. */
export async function lerDados(dir: string): Promise<{ dados?: DadosFonte; problemas: Problema[] }> {
  const problemas: Problema[] = []

  async function lerJson(ficheiro: string): Promise<{ ok: true; valor: unknown } | { ok: false }> {
    let texto: string
    try {
      texto = await readFile(join(dir, ficheiro), 'utf8')
    } catch (e) {
      const emFalta = (e as NodeJS.ErrnoException).code === 'ENOENT'
      problemas.push({ ficheiro, mensagem: emFalta ? 'ficheiro em falta' : `não foi possível ler: ${String(e)}` })
      return { ok: false }
    }
    try {
      return { ok: true, valor: JSON.parse(texto) }
    } catch (e) {
      problemas.push({ ficheiro, mensagem: `JSON inválido: ${(e as Error).message}` })
      return { ok: false }
    }
  }

  async function ler<S extends z.ZodType>(ficheiro: string, esquema: S): Promise<z.output<S> | undefined> {
    const json = await lerJson(ficheiro)
    if (!json.ok) return undefined
    const r = esquema.safeParse(json.valor, { error: erroPt })
    if (!r.success) {
      problemas.push(...problemasDoEsquema(ficheiro, r.error))
      return undefined
    }
    return r.data
  }

  const lista = <S extends z.ZodType>(ficheiro: string, esquema: S) => ler(ficheiro, z.array(esquema))

  const marcas = await lista(FICHEIROS.marcas, MarcaEsquema)
  const linhas = await lista(FICHEIROS.linhas, LinhaEsquema)
  const familias = await lista(FICHEIROS.familias, FamiliaEsquema)
  const acordes = await lista(FICHEIROS.acordes, AcordeEsquema)
  const notas = await lista(FICHEIROS.notas, NotaEsquema)
  const lojas = await lista(FICHEIROS.lojas, LojaEsquema)
  const ofertas = await lista(FICHEIROS.ofertas, OfertaEsquema)
  const precosAtuais = await lista(FICHEIROS.precosAtuais, EstadoOfertaEsquema)
  const precosManuais = await lista(FICHEIROS.precosManuais, PrecoManualEsquema)

  const perfumes: DadosFonte['perfumes'] = []
  for (const ficheiro of await listarPerfumes(dir)) {
    const perfume = await ler(ficheiro, PerfumeEsquema)
    if (perfume) perfumes.push({ ficheiro, perfume })
  }

  if (problemas.length > 0) return { problemas }
  const dados: DadosFonte = {
    marcas: marcas!,
    linhas: linhas!,
    familias: familias!,
    acordes: acordes!,
    notas: notas!,
    perfumes,
    lojas: lojas!,
    ofertas: ofertas!,
    precosAtuais: precosAtuais!,
    precosManuais: precosManuais!,
  }
  return { dados, problemas: verificarIntegridade(dados) }
}

/** Caminhos (relativos a `dir`, com «/») de todos os .json dentro da pasta dos perfumes. */
async function listarPerfumes(dir: string): Promise<string[]> {
  let entradas: string[]
  try {
    entradas = await readdir(join(dir, PASTA_PERFUMES), { recursive: true })
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw e
  }
  return entradas
    .filter((f) => f.endsWith('.json'))
    .map((f) => `${PASTA_PERFUMES}/${f.split(sep).join('/')}`)
    .sort()
}

export function imprimirProblemas(problemas: Problema[]): void {
  for (const p of problemas) console.error(`✗ dados/${p.ficheiro}: ${p.mensagem}`)
  console.error(`\n${problemas.length} ${problemas.length === 1 ? 'problema' : 'problemas'} nos dados.`)
}
