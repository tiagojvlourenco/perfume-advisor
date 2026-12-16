// Leitura e publicação no repositório através da API do GitHub. A publicação é um único commit,
// e só pode tocar nos ficheiros que o serviço gere (ver `caminhoPermitido`).
const API = 'https://api.github.com'

/** O serviço só escreve preços, execuções e o resultado da descoberta; nunca `manuais.json`. */
export function caminhoPermitido(caminho: string): boolean {
  if (caminho.split('/').some((s) => s === '..' || s === '.' || s === '')) return false
  return (
    (caminho.startsWith('dados/precos/') && caminho !== 'dados/precos/manuais.json') ||
    caminho.startsWith('dados/execucoes/') ||
    caminho === 'dados/descoberta/resultado.json'
  )
}

export function criarGithub(token: string, repositorio: string, buscar: typeof fetch = (...a) => fetch(...a)) {
  const base = `${API}/repos/${repositorio}`
  const cabecalhos = {
    Authorization: `Bearer ${token}`,
    'User-Agent': 'perfume-advisor-recolha',
    'X-GitHub-Api-Version': '2022-11-28',
  }

  async function pedir(metodo: string, caminho: string, corpo?: unknown): Promise<Response> {
    return buscar(`${base}/${caminho}`, {
      method: metodo,
      headers: {
        ...cabecalhos,
        Accept: 'application/vnd.github+json',
        ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
  }

  async function json<T>(r: Response, passo: string): Promise<T> {
    if (!r.ok) throw new Error(`GitHub: ${passo} falhou com HTTP ${r.status}`)
    return (await r.json()) as T
  }

  return {
    async lerTexto(caminho: string): Promise<string | undefined> {
      const r = await buscar(`${base}/contents/${caminho.split('/').map(encodeURIComponent).join('/')}?ref=main`, {
        headers: { ...cabecalhos, Accept: 'application/vnd.github.raw' },
      })
      if (r.status === 404) return undefined
      if (!r.ok) throw new Error(`GitHub: leitura de ${caminho} falhou com HTTP ${r.status}`)
      return r.text()
    },

    async publicar(ficheiros: Record<string, string>, mensagem: string): Promise<'publicado' | 'conflito'> {
      const proibidos = Object.keys(ficheiros).filter((c) => !caminhoPermitido(c))
      if (proibidos.length > 0) throw new Error(`GitHub: caminho proibido para o serviço: ${proibidos.join(', ')}`)
      const ref = await json<{ object: { sha: string } }>(await pedir('GET', 'git/ref/heads/main'), 'leitura do ramo')
      const commit = await json<{ tree: { sha: string } }>(await pedir('GET', `git/commits/${ref.object.sha}`), 'leitura do commit')
      const arvore = await json<{ sha: string }>(
        await pedir('POST', 'git/trees', {
          base_tree: commit.tree.sha,
          tree: Object.entries(ficheiros).map(([path, content]) => ({ path, mode: '100644', type: 'blob', content })),
        }),
        'criação da árvore',
      )
      const novo = await json<{ sha: string }>(
        await pedir('POST', 'git/commits', { message: mensagem, tree: arvore.sha, parents: [ref.object.sha] }),
        'criação do commit',
      )
      const r = await pedir('PATCH', 'git/refs/heads/main', { sha: novo.sha, force: false })
      if (r.status === 422) return 'conflito'
      await json(r, 'atualização do ramo')
      return 'publicado'
    },
  }
}

export type Github = ReturnType<typeof criarGithub>
