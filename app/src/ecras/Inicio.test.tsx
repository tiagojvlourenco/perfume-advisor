// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { CatalogoPublicado } from '@core/dados/esquemas'
import { catalogoComPrecos } from '@core/precos/testes/exemplo'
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

  function abrirCom(catalogo: CatalogoPublicado) {
    const router = createMemoryRouter(rotas, { initialEntries: ['/'] })
    render(
      <ProvedorCatalogo carregar={async () => ({ origem: 'rede', catalogo, obtidoEm: new Date().toISOString() })}>
        <RouterProvider router={router} />
      </ProvedorCatalogo>,
    )
  }

  it('mostra no máximo 3 descidas de preço, as maiores primeiro, com ligação à ficha', async () => {
    const c = catalogoComPrecos(new Date())
    c.precosAtuais.find((e) => e.ofertaId === 'loja-a-dior-sauvage-edp-60')!.precoAnteriorCentimos = 7000
    abrirCom(c)
    const cartao = await screen.findByRole('region', { name: 'Descidas de preço' })
    const itens = within(cartao).getAllByRole('listitem')
    expect(itens).toHaveLength(3)
    expect(itens[0]).toHaveTextContent(/Eau de Toilette · 100 ml.*75,00\s€.*−17\s%/)
    expect(itens[1]).toHaveTextContent(/Eau de Parfum · 60 ml.*62,00\s€.*−11\s%/)
    expect(itens[2]).toHaveTextContent(/Eau de Parfum · 100 ml.*89,90\s€.*−10\s%/)
    expect(within(cartao).queryByText(/N°5/)).toBeNull()
    expect(within(itens[0]!).getByRole('link')).toHaveAttribute('href', '/perfume/dior-sauvage-edt')
  })

  it('esconde o cartão das descidas quando não há nenhuma', async () => {
    abrirCom(catalogoExemplo())
    await screen.findByRole('searchbox', { name: 'Pesquisar perfumes' })
    expect(screen.queryByRole('region', { name: 'Descidas de preço' })).toBeNull()
  })

  it('mostra o aviso quando os preços estão parados', async () => {
    const c = catalogoComPrecos(new Date())
    c.recolha.publicadoEm = undefined
    abrirCom(c)
    expect(await screen.findByText('Os preços ainda não foram atualizados.')).toBeInTheDocument()
  })
})
