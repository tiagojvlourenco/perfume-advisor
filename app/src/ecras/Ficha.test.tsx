// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { CatalogoPublicado } from '@core/dados/esquemas'
import { ProvedorCatalogo } from '../dados/ContextoCatalogo'
import type { ResultadoCarga } from '../dados/repositorio'
import { rotas } from '../rotas'
import { catalogoComPrecos } from '@core/precos/testes/exemplo'
import { catalogoExemplo } from '../testes/catalogo'

function abrir(caminhos: string[], catalogo: CatalogoPublicado | null = catalogoExemplo()) {
  const carregar = (): Promise<ResultadoCarga> =>
    catalogo ? Promise.resolve({ origem: 'rede', catalogo, obtidoEm: '2026-12-13T09:12:00.000Z' }) : new Promise(() => {})
  const router = createMemoryRouter(rotas, { initialEntries: caminhos, initialIndex: caminhos.length - 1 })
  render(
    <ProvedorCatalogo carregar={carregar}>
      <RouterProvider router={router} />
    </ProvedorCatalogo>,
  )
  return router
}

const seccao = (titulo: string) => screen.getByRole('region', { name: titulo })
const valorDe = (termo: string) => screen.getByText(termo, { selector: 'dt' }).nextElementSibling?.textContent

describe('Ficha do perfume', () => {
  it('mostra a marca, o nome, a concentração, o género, a família e o resumo', async () => {
    abrir(['/perfume/dior-sauvage-edp'])
    expect(await screen.findByRole('heading', { level: 1, name: 'Sauvage' })).toBeInTheDocument()
    expect(screen.getByText('Dior', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('Eau de Parfum · Masculino · Amadeirada')).toBeInTheDocument()
    expect(screen.getByText('Resumo de exemplo de Sauvage.')).toBeInTheDocument()
  })

  it('mostra os tamanhos por volume, com o formato quando não é o normal', async () => {
    const c = catalogoExemplo()
    const p = c.perfumes.find((x) => x.id === 'dior-sauvage-edp')!
    const fonte = p.variantes[0]!.fonte
    p.variantes = [
      { id: 'a-200', volumeMl: 200, formato: 'normal', fonte },
      { id: 'a-60', volumeMl: 60, formato: 'normal', fonte },
      { id: 'a-300', volumeMl: 300, formato: 'recarga', fonte },
    ]
    abrir(['/perfume/dior-sauvage-edp'], c)
    await screen.findByRole('heading', { level: 1, name: 'Sauvage' })
    const itens = within(seccao('Tamanhos')).getAllByRole('listitem').map((li) => li.textContent)
    expect(itens).toEqual(['60 ml', '200 ml', '300 ml (recarga)'])
  })

  it('mostra a pirâmide quando a marca a dá', async () => {
    abrir(['/perfume/dior-sauvage-edp'])
    await screen.findByRole('heading', { level: 1, name: 'Sauvage' })
    const notas = seccao('Notas olfativas')
    expect(within(notas).getByText('Saída').nextElementSibling).toHaveTextContent('Bergamota')
    expect(within(notas).getByText('Coração').nextElementSibling).toHaveTextContent('Lavanda')
    expect(within(notas).getByText('Fundo').nextElementSibling).toHaveTextContent('Baunilha')
    expect(within(notas).queryByText('Notas principais')).toBeNull()
  })

  it('mostra «Notas principais» quando a marca não separa por camadas', async () => {
    abrir(['/perfume/chanel-bleu-de-chanel-edp'])
    await screen.findByRole('heading', { level: 1, name: 'Bleu de Chanel' })
    const notas = seccao('Notas olfativas')
    expect(within(notas).getByText('Notas principais').nextElementSibling).toHaveTextContent('Cedro, Sândalo')
    expect(within(notas).queryByText('Saída')).toBeNull()
  })

  it('assinala cada informação que não tem fonte', async () => {
    abrir(['/perfume/armani-si-edp'])
    await screen.findByRole('heading', { level: 1, name: 'Sì' })
    expect(screen.getByText('Eau de Parfum · Feminino')).toBeInTheDocument()
    expect(valorDe('Família olfativa')).toBe('Informação não disponível')
    expect(valorDe('Ano de lançamento')).toBe('Informação não disponível')
    expect(valorDe('Perfumista')).toBe('Informação não disponível')
    for (const titulo of ['Estação e ocasiões', 'Fixação e projeção', 'Perfumes semelhantes']) {
      expect(seccao(titulo)).toHaveTextContent('Informação não disponível')
    }
    expect(seccao('Preços')).toHaveTextContent('Ainda não há preços para este perfume.')
    expect(document.body.textContent).not.toMatch(/undefined|null/)
  })

  it('a secção Preços mostra os preços por tamanho, com a ligação para cada loja', async () => {
    abrir(['/perfume/dior-sauvage-edp'], catalogoComPrecos(new Date()))
    await screen.findByRole('heading', { level: 1, name: 'Sauvage' })
    const precos = seccao('Preços')
    expect(within(precos).getByRole('group', { name: 'Eau de Parfum · 100 ml' })).toHaveTextContent('Melhor preço 89,90 €')
    expect(within(precos).getByRole('group', { name: 'Eau de Parfum · 60 ml' })).toBeInTheDocument()
    expect(within(precos).getAllByRole('link', { name: /Ver na loja/ }).length).toBeGreaterThan(0)
    expect(precos).not.toHaveTextContent('Ainda não há preços para este perfume.')
  })

  it('mostra o ano e os perfumistas quando existem', async () => {
    const c = catalogoExemplo()
    const p = c.perfumes.find((x) => x.id === 'armani-si-edp')!
    const fonte = p.variantes[0]!.fonte
    p.anoLancamento = { valor: 2013, fonte }
    p.perfumistas = { nomes: ['Pessoa A', 'Pessoa B'], fonte }
    abrir(['/perfume/armani-si-edp'], c)
    await screen.findByRole('heading', { level: 1, name: 'Sì' })
    expect(valorDe('Ano de lançamento')).toBe('2013')
    expect(valorDe('Perfumistas')).toBe('Pessoa A, Pessoa B')
  })

  it('lista cada fonte uma vez, com o tipo, o site, a data e o que suporta', async () => {
    const c = catalogoExemplo()
    const p = c.perfumes.find((x) => x.id === 'dior-sauvage-edp')!
    p.familia = {
      id: 'amadeirada',
      fonte: { url: 'https://github.com/x/y/blob/main/docs/CATALOGO.md', consultadaEm: '2026-12-14', tipo: 'classificacao_propria' },
    }
    abrir(['/perfume/dior-sauvage-edp'], c)
    await screen.findByRole('heading', { level: 1, name: 'Sauvage' })
    const itens = within(seccao('Fontes')).getAllByRole('listitem')
    expect(itens).toHaveLength(2)
    expect(itens[0]).toHaveTextContent('Outra fonte')
    expect(itens[0]).toHaveTextContent('consultada em 13/12/2026')
    expect(itens[0]).toHaveTextContent('resumo, notas, tamanhos')
    const ligacao = within(itens[0]!).getByRole('link', { name: 'exemplo.pt' })
    expect(ligacao).toHaveAttribute('href', 'https://exemplo.pt/fonte')
    expect(ligacao).toHaveAttribute('target', '_blank')
    expect(ligacao).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(itens[1]).toHaveTextContent('Classificação do Perfume Advisor')
    expect(itens[1]).toHaveTextContent('família')
  })

  it('mostra «Perfume não encontrado» para um id que não existe', async () => {
    abrir(['/perfume/nao-existe'])
    expect(await screen.findByRole('heading', { level: 1, name: 'Perfume não encontrado' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir para Explorar' })).toHaveAttribute('href', '/explorar')
  })

  it('mostra que está a carregar', () => {
    abrir(['/perfume/dior-sauvage-edp'], null)
    expect(screen.getByText('A carregar o catálogo…')).toBeInTheDocument()
  })

  it('mantém Explorar ativo na navegação', async () => {
    abrir(['/perfume/dior-sauvage-edp'])
    await screen.findByRole('heading', { level: 1, name: 'Sauvage' })
    const nav = screen.getByRole('navigation', { name: 'Secções principais' })
    expect(within(nav).getByRole('link', { name: 'Explorar' })).toHaveAttribute('aria-current', 'page')
  })

  it('volta a Explorar com a pesquisa como estava', async () => {
    const router = abrir(['/explorar?q=sauvage', '/perfume/dior-sauvage-edp'])
    await screen.findByRole('heading', { level: 1, name: 'Sauvage' })
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(router.state.location.pathname).toBe('/explorar')
    expect(router.state.location.search).toBe('?q=sauvage')
  })

  it('aberta diretamente, oferece a ligação para Explorar', async () => {
    abrir(['/perfume/dior-sauvage-edp'])
    await screen.findByRole('heading', { level: 1, name: 'Sauvage' })
    expect(screen.getByRole('link', { name: 'Ir para Explorar' })).toHaveAttribute('href', '/explorar')
  })
})
