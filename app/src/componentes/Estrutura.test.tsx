// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { rotas } from '../rotas'

function abrir(caminho = '/') {
  render(<RouterProvider router={createMemoryRouter(rotas, { initialEntries: [caminho] })} />)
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
    expect(screen.getByText('Ainda não há perfumes no catálogo.')).toBeInTheDocument()
  })

  it('mostra o estado vazio honesto de cada secção', () => {
    const casos: Array<[string, string]> = [
      ['/', 'Ainda não há perfumes no catálogo.'],
      ['/explorar', 'A pesquisa e os filtros chegam com o catálogo.'],
      ['/comparar', 'A comparação de preços chega com as primeiras lojas.'],
      ['/favoritos', 'Ainda não tens favoritos.'],
    ]
    for (const [caminho, texto] of casos) {
      const { unmount } = render(
        <RouterProvider router={createMemoryRouter(rotas, { initialEntries: [caminho] })} />,
      )
      expect(screen.getByText(texto)).toBeInTheDocument()
      unmount()
    }
  })
})
