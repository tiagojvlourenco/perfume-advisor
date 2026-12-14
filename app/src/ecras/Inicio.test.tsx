// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ProvedorCatalogo } from '../dados/ContextoCatalogo'
import type { ResultadoCarga } from '../dados/repositorio'
import { rotas } from '../rotas'
import { catalogoExemplo } from '../testes/catalogo'

const comExemplo = async (): Promise<ResultadoCarga> => ({
  origem: 'rede',
  catalogo: catalogoExemplo(),
  obtidoEm: '2026-12-13T09:12:00.000Z',
})

describe('Início', () => {
  it('a pesquisa rápida leva a Explorar com o termo', async () => {
    const router = createMemoryRouter(rotas, { initialEntries: ['/'] })
    render(
      <ProvedorCatalogo carregar={comExemplo}>
        <RouterProvider router={router} />
      </ProvedorCatalogo>,
    )
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Pesquisar perfumes' }), 'sauvage{Enter}')
    expect(await screen.findByRole('heading', { level: 1, name: 'Explorar' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Pesquisar' })).toHaveValue('sauvage')
    expect(router.state.location.search).toBe('?q=sauvage')
  })
})
