// Interpretação do robots.txt (RFC 9309): grupo do agente pelo nome, senão «*»; a regra mais longa ganha.

interface Regra {
  permite: boolean
  padrao: string
}

function descodificar(texto: string): string {
  try {
    return decodeURIComponent(texto)
  } catch {
    return texto
  }
}

function paraExpressao(padrao: string): RegExp {
  const ancorado = padrao.endsWith('$')
  const corpo = (ancorado ? padrao.slice(0, -1) : padrao)
    .split('*')
    .map((parte) => parte.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  return new RegExp(`^${corpo}${ancorado ? '$' : ''}`)
}

/** Lê os grupos do ficheiro: cada grupo tem os agentes (em minúsculas) e as regras. */
function grupos(robots: string): Array<{ agentes: string[]; regras: Regra[] }> {
  const lista: Array<{ agentes: string[]; regras: Regra[] }> = []
  let atual: { agentes: string[]; regras: Regra[] } | undefined
  for (const bruta of robots.split(/\r?\n/)) {
    const linha = bruta.replace(/#.*$/, '').trim()
    const separador = linha.indexOf(':')
    if (separador < 0) continue
    const campo = linha.slice(0, separador).trim().toLowerCase()
    const valor = linha.slice(separador + 1).trim()
    if (campo === 'user-agent') {
      if (!atual || atual.regras.length > 0) {
        atual = { agentes: [], regras: [] }
        lista.push(atual)
      }
      atual.agentes.push(valor.toLowerCase())
    } else if ((campo === 'allow' || campo === 'disallow') && atual && valor !== '') {
      atual.regras.push({ permite: campo === 'allow', padrao: descodificar(valor) })
    }
  }
  return lista
}

/** Verdadeiro se o robots.txt permite ao agente pedir o URL. Um ficheiro vazio permite tudo. */
export function robotsPermite(robots: string, url: string, agente = 'PerfumeAdvisor'): boolean {
  const todos = grupos(robots)
  const nome = agente.toLowerCase()
  let escolhidos = todos.filter((g) => g.agentes.includes(nome))
  if (escolhidos.length === 0) escolhidos = todos.filter((g) => g.agentes.includes('*'))
  const regras = escolhidos.flatMap((g) => g.regras)

  const u = new URL(url)
  const caminho = descodificar(u.pathname + u.search)
  let melhor: Regra | undefined
  for (const r of regras) {
    if (!paraExpressao(r.padrao).test(caminho)) continue
    if (
      !melhor ||
      r.padrao.length > melhor.padrao.length ||
      (r.padrao.length === melhor.padrao.length && r.permite)
    ) {
      melhor = r
    }
  }
  return melhor?.permite ?? true
}
