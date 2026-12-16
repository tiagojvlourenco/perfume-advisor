// Ligações e variáveis do Worker (ver wrangler.jsonc). Os segredos são definidos no painel do Cloudflare.
export interface Ambiente {
  BD: D1Database
  GITHUB_TOKEN: string
  CHAVE_ATUALIZACAO: string
  REPOSITORIO: string
  ORIGEM_SITE: string
  CATALOGO_URL: string
  MODO: 'sonda' | 'producao'
}
