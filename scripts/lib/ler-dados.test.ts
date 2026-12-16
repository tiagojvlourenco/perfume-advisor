import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { perfumeExemplo } from '../../core/dados/testes/exemplo'
import { lerDados } from './ler-dados'

let dir: string

async function escrever(relativo: string, conteudo: string) {
  const caminho = join(dir, relativo)
  await mkdir(join(caminho, '..'), { recursive: true })
  await writeFile(caminho, conteudo)
}

/** A mesma estrutura de ficheiros vazios que existe em dados/ no repositório. */
async function criarVazios() {
  for (const f of ['marcas', 'linhas', 'familias', 'acordes', 'notas']) await escrever(`catalogo/${f}.json`, '[]')
  await escrever('catalogo/perfumes/.gitkeep', '')
  for (const f of ['lojas.json', 'ofertas.json', 'precos/atual.json', 'precos/manuais.json']) await escrever(f, '[]')
  await escrever('precos/recolha.json', '{ "lojas": [] }')
  await escrever('precos/historico/.gitkeep', '')
  await escrever('execucoes/.gitkeep', '')
  await escrever('descoberta/candidatos.json', '[]')
  await escrever('descoberta/resultado.json', '[]')
}

const episodio = (desde: string, precoCentimos: number) =>
  JSON.stringify({ ofertaId: 'oferta-1', desde, precoCentimos, disponibilidade: 'disponivel' })

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'pa-dados-'))
  await criarVazios()
})
afterEach(() => rm(dir, { recursive: true, force: true }))

describe('lerDados', () => {
  it('aceita a estrutura vazia do repositório', async () => {
    const r = await lerDados(dir)
    expect(r.problemas).toEqual([])
    expect(r.dados?.perfumes).toHaveLength(0)
  })

  it('indica o ficheiro com JSON mal formado', async () => {
    await escrever('catalogo/marcas.json', '[{"id": "dior",]')
    const r = await lerDados(dir)
    expect(r.problemas).toHaveLength(1)
    expect(r.problemas[0]!.ficheiro).toBe('catalogo/marcas.json')
    expect(r.problemas[0]!.mensagem).toMatch(/^JSON inválido/)
    expect(r.dados).toBeUndefined()
  })

  it('indica o ficheiro em falta', async () => {
    await rm(join(dir, 'lojas.json'))
    const r = await lerDados(dir)
    expect(r.problemas).toEqual([{ ficheiro: 'lojas.json', mensagem: 'ficheiro em falta' }])
  })

  it('indica o ficheiro e o campo que não passam no esquema', async () => {
    const p = perfumeExemplo()
    await escrever(
      'catalogo/perfumes/marca-a/marca-a-perfume-1-edp.json',
      JSON.stringify({ ...p, variantes: [{ ...p.variantes[0], volumeMl: 0 }] }),
    )
    const r = await lerDados(dir)
    expect(r.problemas.map((x) => x.ficheiro)).toEqual(['catalogo/perfumes/marca-a/marca-a-perfume-1-edp.json'])
    expect(r.problemas[0]!.mensagem).toMatch(/^variantes\[0\]\.volumeMl: /)
  })

  it('assinala o perfume guardado na pasta errada', async () => {
    await escrever('catalogo/marcas.json', JSON.stringify([{ id: 'marca-a', nome: 'Marca A' }]))
    const { descricao: _d, notas: _n, linhaId: _l, ...p } = perfumeExemplo()
    await escrever('catalogo/perfumes/outra/x.json', JSON.stringify({ ...p, estado: 'rascunho' }))
    const r = await lerDados(dir)
    expect(r.problemas).toEqual([
      {
        ficheiro: 'catalogo/perfumes/outra/x.json',
        mensagem: 'o ficheiro devia ser catalogo/perfumes/marca-a/marca-a-perfume-1-edp.json',
      },
    ])
  })

  it('lê o histórico em JSONL e indica a linha com erro', async () => {
    const linhas = [
      episodio('2026-01-01T03:00:00.000Z', 1000),
      episodio('2026-02-01T03:00:00.000Z', 900),
      episodio('2026-03-01T03:00:00.000Z', -5),
    ]
    await escrever('precos/historico/2026.jsonl', `${linhas.join('\n')}\n`)
    const r = await lerDados(dir)
    expect(r.problemas).toHaveLength(1)
    expect(r.problemas[0]!.ficheiro).toBe('precos/historico/2026.jsonl')
    expect(r.problemas[0]!.mensagem).toMatch(/^linha 3: precoCentimos: /)
  })

  it('indica a linha de JSONL mal formada', async () => {
    await escrever('execucoes/2026-12.jsonl', '{"cicloIniciadoEm": \n')
    const r = await lerDados(dir)
    expect(r.problemas).toHaveLength(1)
    expect(r.problemas[0]!.ficheiro).toBe('execucoes/2026-12.jsonl')
    expect(r.problemas[0]!.mensagem).toMatch(/^linha 1: JSON inválido/)
  })

  it('junta os episódios de todos os anos e ignora linhas vazias', async () => {
    await escrever('precos/historico/2025.jsonl', `${episodio('2025-12-01T03:00:00.000Z', 1100)}\n\n`)
    await escrever('precos/historico/2026.jsonl', episodio('2026-01-01T03:00:00.000Z', 1000))
    const r = await lerDados(dir)
    expect(r.problemas).toEqual([])
    expect(r.dados?.historico.map((e) => e.precoCentimos)).toEqual([1100, 1000])
  })

  it('aceita pastas de histórico e execuções vazias', async () => {
    const r = await lerDados(dir)
    expect(r.problemas).toEqual([])
    expect(r.dados?.historico).toEqual([])
    expect(r.dados?.execucoes).toEqual([])
    expect(r.dados?.recolha).toEqual({ lojas: [] })
  })
})
