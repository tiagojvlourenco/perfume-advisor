import { describe, expect, it } from 'vitest'
import { criarGithub } from './github'

interface Chamada {
  metodo: string
  url: string
  cabecalhos: Record<string, string>
  corpo?: unknown
}

function buscarFalso(respostas: Response[]) {
  const chamadas: Chamada[] = []
  const buscar = (async (url: string, init?: RequestInit) => {
    chamadas.push({
      metodo: init?.method ?? 'GET',
      url,
      cabecalhos: Object.fromEntries(new Headers(init?.headers).entries()),
      corpo: init?.body ? JSON.parse(String(init.body)) : undefined,
    })
    const r = respostas.shift()
    if (!r) throw new Error('pedido a mais')
    return r
  }) as typeof fetch
  return { buscar, chamadas }
}

const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status })
const API = 'https://api.github.com/repos/dono/repo'

describe('GitHub', () => {
  it('publica num só commit: os 5 pedidos por ordem, com a árvore e a mensagem', async () => {
    const { buscar, chamadas } = buscarFalso([
      json({ object: { sha: 'c0' } }),
      json({ tree: { sha: 't0' } }),
      json({ sha: 't1' }, 201),
      json({ sha: 'c1' }, 201),
      json({ object: { sha: 'c1' } }),
    ])
    const g = criarGithub('segredo', 'dono/repo', buscar)
    const r = await g.publicar(
      { 'dados/precos/atual.json': '[]\n', 'dados/execucoes/2026-12.jsonl': '{"a":1}\n' },
      'Preços: publicação automática de 16/12/2026',
    )
    expect(r).toBe('publicado')
    expect(chamadas.map((c) => `${c.metodo} ${c.url}`)).toEqual([
      `GET ${API}/git/ref/heads/main`,
      `GET ${API}/git/commits/c0`,
      `POST ${API}/git/trees`,
      `POST ${API}/git/commits`,
      `PATCH ${API}/git/refs/heads/main`,
    ])
    expect(chamadas[2]!.corpo).toEqual({
      base_tree: 't0',
      tree: [
        { path: 'dados/precos/atual.json', mode: '100644', type: 'blob', content: '[]\n' },
        { path: 'dados/execucoes/2026-12.jsonl', mode: '100644', type: 'blob', content: '{"a":1}\n' },
      ],
    })
    expect(chamadas[3]!.corpo).toEqual({ message: 'Preços: publicação automática de 16/12/2026', tree: 't1', parents: ['c0'] })
    expect(chamadas[4]!.corpo).toEqual({ sha: 'c1', force: false })
    for (const c of chamadas) {
      expect(c.cabecalhos).toMatchObject({
        authorization: 'Bearer segredo',
        'user-agent': 'perfume-advisor-recolha',
        'x-github-api-version': '2022-11-28',
      })
    }
  })

  it('o ramo ter avançado entretanto (422) dá conflito', async () => {
    const { buscar } = buscarFalso([
      json({ object: { sha: 'c0' } }),
      json({ tree: { sha: 't0' } }),
      json({ sha: 't1' }, 201),
      json({ sha: 'c1' }, 201),
      json({ message: 'Update is not a fast forward' }, 422),
    ])
    expect(await criarGithub('s', 'dono/repo', buscar).publicar({ 'dados/precos/atual.json': '[]' }, 'm')).toBe('conflito')
  })

  it('outro erro do GitHub lança um erro', async () => {
    const { buscar } = buscarFalso([json({ message: 'Bad credentials' }, 401)])
    await expect(criarGithub('s', 'dono/repo', buscar).publicar({ 'dados/precos/atual.json': '[]' }, 'm')).rejects.toThrow(/401/)
  })

  it('recusa caminhos fora de dados/precos, dados/execucoes e do resultado da descoberta, sem fazer pedidos', async () => {
    const { buscar, chamadas } = buscarFalso([])
    const g = criarGithub('s', 'dono/repo', buscar)
    for (const caminho of ['dados/precos/manuais.json', 'dados/ofertas.json', 'dados/precos/../ofertas.json', 'dados/descoberta/candidatos.json', '.github/workflows/x.yml']) {
      await expect(g.publicar({ [caminho]: 'x' }, 'm')).rejects.toThrow(/proibido/)
    }
    expect(chamadas).toEqual([])
    const { buscar: b2 } = buscarFalso([json({ object: { sha: 'c0' } }), json({ tree: { sha: 't0' } }), json({ sha: 't1' }), json({ sha: 'c1' }), json({})])
    await expect(
      criarGithub('s', 'dono/repo', b2).publicar(
        { 'dados/precos/historico/2026.jsonl': '', 'dados/precos/recolha.json': '{}', 'dados/descoberta/resultado.json': '[]', 'dados/execucoes/sonda.json': '{}' },
        'm',
      ),
    ).resolves.toBe('publicado')
  })

  it('lerTexto lê o conteúdo em bruto do ramo main; 404 dá undefined', async () => {
    const { buscar, chamadas } = buscarFalso([new Response('[{"id":"x"}]'), new Response('Not Found', { status: 404 })])
    const g = criarGithub('s', 'dono/repo', buscar)
    expect(await g.lerTexto('dados/descoberta/candidatos.json')).toBe('[{"id":"x"}]')
    expect(await g.lerTexto('dados/execucoes/2027-01.jsonl')).toBeUndefined()
    expect(chamadas[0]!.url).toBe(`${API}/contents/dados/descoberta/candidatos.json?ref=main`)
    expect(chamadas[0]!.cabecalhos.accept).toBe('application/vnd.github.raw')
  })
})
