// Só para testes: uma «rede» em memória com o site publicado, as lojas (robots.txt e páginas) e um
// GitHub mínimo (conteúdos e a sequência ref → commit → árvore → commit → ref da publicação).

export interface GithubFalso {
  ficheiros: Record<string, string>
  commits: Array<{ mensagem: string; ficheiros: Record<string, string> }>
  /** Faz o próximo PATCH do ramo responder 422 (o ramo avançou entretanto). */
  conflitoNoProximo: boolean
}

export interface RedeFalsa {
  buscar: typeof fetch
  /** URL de cada pedido feito, por ordem. */
  pedidos: string[]
  github: GithubFalso
  /** Respostas por URL exato (páginas, catálogo). Um número responde com esse código HTTP. */
  respostas: Map<string, string | number | (() => Response)>
  /** Conteúdo do robots.txt por origem; sem entrada, responde 404. */
  robots: Map<string, string | number>
}

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } })

export function criarRedeFalsa(ficheirosGithub: Record<string, string> = {}): RedeFalsa {
  const github: GithubFalso = { ficheiros: { ...ficheirosGithub }, commits: [], conflitoNoProximo: false }
  const arvores = new Map<string, Record<string, string>>()
  const pendentes = new Map<string, { mensagem: string; arvore: string }>()
  let cabeca = 'c0'
  let n = 0

  function api(metodo: string, caminho: string, corpo: unknown): Response {
    const conteudo = /^contents\/(.+)$/.exec(caminho)
    if (metodo === 'GET' && conteudo) {
      const texto = github.ficheiros[decodeURIComponent(conteudo[1]!)]
      return texto === undefined ? new Response('Not Found', { status: 404 }) : new Response(texto)
    }
    if (metodo === 'GET' && caminho === 'git/ref/heads/main') return json({ object: { sha: cabeca } })
    if (metodo === 'GET' && caminho.startsWith('git/commits/')) return json({ tree: { sha: `t-${caminho.slice(12)}` } })
    if (metodo === 'POST' && caminho === 'git/trees') {
      const c = corpo as { tree: Array<{ path: string; content: string }> }
      const sha = `t${++n}`
      arvores.set(sha, Object.fromEntries(c.tree.map((e) => [e.path, e.content])))
      return json({ sha }, 201)
    }
    if (metodo === 'POST' && caminho === 'git/commits') {
      const c = corpo as { message: string; tree: string }
      const sha = `c${++n}`
      pendentes.set(sha, { mensagem: c.message, arvore: c.tree })
      return json({ sha }, 201)
    }
    if (metodo === 'PATCH' && caminho === 'git/refs/heads/main') {
      if (github.conflitoNoProximo) {
        github.conflitoNoProximo = false
        return json({ message: 'Update is not a fast forward' }, 422)
      }
      const { sha } = corpo as { sha: string }
      const p = pendentes.get(sha)!
      const ficheiros = arvores.get(p.arvore)!
      Object.assign(github.ficheiros, ficheiros)
      github.commits.push({ mensagem: p.mensagem, ficheiros })
      cabeca = sha
      return json({ object: { sha } })
    }
    return json({ message: `pedido inesperado: ${metodo} ${caminho}` }, 400)
  }

  const rede: RedeFalsa = {
    pedidos: [],
    github,
    respostas: new Map(),
    robots: new Map(),
    buscar: (async (entrada: string | URL | Request, init?: RequestInit) => {
      const url = String(entrada instanceof Request ? entrada.url : entrada)
      rede.pedidos.push(url)
      const u = new URL(url)
      if (u.hostname === 'api.github.com') {
        const caminho = u.pathname.replace(/^\/repos\/[^/]+\/[^/]+\//, '')
        return api(init?.method ?? 'GET', caminho, init?.body ? JSON.parse(String(init.body)) : undefined)
      }
      if (u.pathname === '/robots.txt') {
        const r = rede.robots.get(u.origin)
        if (r === undefined) return new Response('Not Found', { status: 404 })
        return typeof r === 'number' ? new Response('', { status: r }) : new Response(r)
      }
      const r = rede.respostas.get(url)
      if (r === undefined) return new Response('Not Found', { status: 404 })
      if (typeof r === 'number') return new Response('', { status: r })
      if (typeof r === 'function') return r()
      return new Response(r)
    }) as typeof fetch,
  }
  return rede
}

/** Pedidos feitos às lojas (sem robots.txt, sem o site publicado e sem o GitHub). */
export const pedidosAsLojas = (pedidos: string[], site: string) =>
  pedidos.filter((p) => !p.startsWith('https://api.github.com/') && !p.startsWith(site) && !p.endsWith('/robots.txt'))
