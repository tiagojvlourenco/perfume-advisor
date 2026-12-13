// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ProvedorCatalogo } from '../dados/ContextoCatalogo'
import type { ResultadoCarga } from '../dados/repositorio'
import { rotas } from '../rotas'
import { catalogoComUmPerfume, catalogoVazio } from '../testes/catalogo'

const OBTIDO = '2026-12-13T09:12:00.000Z'
const comCatalogoVazio = async (): Promise<ResultadoCarga> => ({
  origem: 'rede',
  catalogo: catalogoVazio(),
  obtidoEm: OBTIDO,
})

function app(caminho: string, carregar = comCatalogoVazio) {
  return (
    <ProvedorCatalogo carregar={carregar}>
      <RouterProvider router={createMemoryRouter(rotas, { initialEntries: [caminho] })} />
    </ProvedorCatalogo>
  )
}

function abrir(caminho = '/', carregar = comCatalogoVazio) {
  return render(app(caminho, carregar))
}

const navegacao = () => screen.getByRole('navigation', { name: 'Secções principais' })

describe('Estrutura', () => {
  it('mostra o nome da app', () => {
    abrir()
    expect(screen.getByRole('link', { name: 'Perfume Advisor' })).toBeInTheDocument()
  })

  it('mostra as cinco secções pela ordem certa', () => {
    abrir()
    const rotulos = within(navegacao())
      .getAllByRole('link')
      .map((l) => l.textContent?.trim())
    expect(rotulos).toEqual(['Início', 'Explorar', 'Comparar', 'Favoritos', 'Coleção'])
  })

  it('abre a secção escolhida', async () => {
    abrir()
    await userEvent.click(within(navegacao()).getByRole('link', { name: 'Coleção' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Coleção' })).toBeInTheDocument()
    expect(screen.getByText('A tua coleção está vazia.')).toBeInTheDocument()
  })

  it('marca a secção atual', () => {
    abrir('/favoritos')
    const nav = within(navegacao())
    expect(nav.getByRole('link', { name: 'Favoritos' })).toHaveAttribute('aria-current', 'page')
    expect(nav.getByRole('link', { name: 'Início' })).not.toHaveAttribute('aria-current')
  })

  it('abre o consultor a partir do cabeçalho', async () => {
    abrir()
    await userEvent.click(screen.getByRole('link', { name: 'Consultor' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Consultor' })).toBeInTheDocument()
    expect(screen.getByText('O consultor chega quando houver catálogo.')).toBeInTheDocument()
  })

  it('abre as definições a partir do cabeçalho', async () => {
    abrir()
    await userEvent.click(screen.getByRole('link', { name: 'Definições' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Definições' })).toBeInTheDocument()
  })

  it('mostra página não encontrada numa rota desconhecida', async () => {
    abrir('/nao-existe')
    expect(screen.getByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Voltar ao Início' }))
    expect(await screen.findByText('Ainda não há perfumes no catálogo.')).toBeInTheDocument()
  })

  it('mostra o estado vazio honesto de cada secção', async () => {
    const casos: Array<[string, string]> = [
      ['/', 'Ainda não há perfumes no catálogo.'],
      ['/explorar', 'A pesquisa e os filtros chegam com o catálogo.'],
      ['/comparar', 'A comparação de preços chega com as primeiras lojas.'],
      ['/favoritos', 'Ainda não tens favoritos.'],
    ]
    for (const [caminho, texto] of casos) {
      const { unmount } = abrir(caminho)
      expect(await screen.findByText(texto)).toBeInTheDocument()
      unmount()
    }
  })

  it('mostra no Início quantos perfumes há no catálogo', async () => {
    abrir('/', async () => ({ origem: 'rede', catalogo: catalogoComUmPerfume(), obtidoEm: OBTIDO }))
    expect(await screen.findByText('1 perfume no catálogo')).toBeInTheDocument()
    expect(screen.queryByText('Ainda não há perfumes no catálogo.')).toBeNull()
  })

  it('não mostra o catálogo como vazio enquanto ainda está a carregar', () => {
    abrir('/', () => new Promise(() => {}))
    expect(screen.getByText('A carregar o catálogo…')).toBeInTheDocument()
    expect(screen.queryByText('Ainda não há perfumes no catálogo.')).toBeNull()
  })

  it('na primeira abertura sem rede mostra o aviso e não um catálogo vazio', async () => {
    abrir('/', async () => ({ origem: 'nenhuma', motivo: 'sem_ligacao' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Ainda não há dados guardados neste aparelho.')
    expect(screen.queryByText('Ainda não há perfumes no catálogo.')).toBeNull()
  })
})
