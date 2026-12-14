// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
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

function abrir(caminho = '/explorar', carregar = comExemplo) {
  const router = createMemoryRouter(rotas, { initialEntries: [caminho] })
  render(
    <ProvedorCatalogo carregar={carregar}>
      <RouterProvider router={router} />
    </ProvedorCatalogo>,
  )
  return router
}

const cartoes = () => within(screen.getByRole('list', { name: 'Perfumes' })).getAllByRole('link')
const pesquisa = () => screen.getByRole('searchbox', { name: 'Pesquisar' })

describe('Explorar', () => {
  it('sem pesquisa mostra todos os perfumes, ordenados por nome', async () => {
    abrir()
    expect(await screen.findByText('11 perfumes')).toBeInTheDocument()
    expect(cartoes()).toHaveLength(11)
    expect(cartoes()[0]).toHaveTextContent('Bleu de Chanel')
    expect(cartoes()[0]).toHaveAttribute('href', '/perfume/chanel-bleu-de-chanel-edp')
  })

  it('a pesquisa tolera erros e atualiza a contagem e o endereço', async () => {
    const router = abrir()
    await screen.findByText('11 perfumes')
    await userEvent.type(pesquisa(), 'sovage')
    expect(screen.getByText('3 perfumes')).toBeInTheDocument()
    for (const c of cartoes()) expect(c.textContent).toMatch(/Sau?vage/)
    expect(router.state.location.search).toBe('?q=sovage')
  })

  it('combina filtros escolhidos na folha de filtros', async () => {
    abrir()
    await screen.findByText('11 perfumes')
    await userEvent.click(screen.getByRole('button', { name: 'Filtros' }))
    const folha = screen.getByRole('dialog', { name: 'Filtros' })
    await userEvent.click(within(folha).getByRole('checkbox', { name: /^Masculino/ }))
    await userEvent.click(within(folha).getByRole('checkbox', { name: /^Dior/ }))
    await userEvent.click(within(folha).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('2 perfumes')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retirar Masculino' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retirar Dior' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filtros · 2' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Retirar Dior' }))
    expect(screen.getByText('4 perfumes')).toBeInTheDocument()
  })

  it('desativa as opções que dariam 0 perfumes', async () => {
    abrir('/explorar?genero=masculino')
    await screen.findByText('4 perfumes')
    await userEvent.click(screen.getByRole('button', { name: 'Filtros · 1' }))
    const lancome = within(screen.getByRole('dialog', { name: 'Filtros' })).getByRole('checkbox', { name: /^Lancôme/ })
    expect(lancome).toBeDisabled()
    expect(lancome).toHaveAccessibleName('Lancôme (0)')
  })

  it('fecha a folha de filtros com Escape e devolve o foco ao botão', async () => {
    abrir()
    await screen.findByText('11 perfumes')
    const botao = screen.getByRole('button', { name: 'Filtros' })
    await userEvent.click(botao)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(botao).toHaveFocus()
  })

  it('sem resultados explica e permite limpar tudo', async () => {
    abrir('/explorar?q=xyzxyz&genero=feminino')
    expect(await screen.findByText('Nenhum perfume corresponde à pesquisa.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Limpar pesquisa e filtros' }))
    expect(screen.getByText('11 perfumes')).toBeInTheDocument()
    expect(pesquisa()).toHaveValue('')
  })

  it('lê a pesquisa e os filtros do endereço', async () => {
    abrir('/explorar?q=dior&genero=masculino')
    expect(await screen.findByText('2 perfumes')).toBeInTheDocument()
    expect(pesquisa()).toHaveValue('dior')
    expect(screen.getByRole('button', { name: 'Retirar Masculino' })).toBeInTheDocument()
  })

  it('ordena por marca', async () => {
    const router = abrir()
    await screen.findByText('11 perfumes')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Ordenar' }), 'Marca')
    expect(cartoes()[0]).toHaveTextContent('Colonia')
    expect(router.state.location.search).toBe('?ordem=marca')
  })

  it('mostra que está a carregar', () => {
    abrir('/explorar', () => new Promise(() => {}))
    expect(screen.getByText('A carregar o catálogo…')).toBeInTheDocument()
  })
})
