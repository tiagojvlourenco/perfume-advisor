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

function abrir(caminho: string, catalogo: CatalogoPublicado = catalogoComPrecos(new Date())) {
  const carregar = async (): Promise<ResultadoCarga> => ({ origem: 'rede', catalogo, obtidoEm: new Date().toISOString() })
  const router = createMemoryRouter(rotas, { initialEntries: [caminho] })
  render(
    <ProvedorCatalogo carregar={carregar}>
      <RouterProvider router={router} />
    </ProvedorCatalogo>,
  )
  return router
}

const contem = (texto: string | undefined, ...padroes: RegExp[]) => {
  for (const p of padroes) expect(texto).toMatch(p)
}

async function linhas() {
  const lista = await screen.findByRole('list', { name: 'Melhores preços' })
  return within(lista).getAllByRole('listitem').map((li) => li.textContent ?? '')
}

// Melhores preços do catálogo de exemplo: Sauvage EDT 100 ml 75,00 € (−17 %), Sauvage EDP 100 ml
// 89,90 € (−10 %), N°5 100 ml 115,00 € (−4 %) e Sauvage EDP 60 ml 62,00 € (sem preço anterior).
describe('Comparar', () => {
  it('por defeito, as maiores descidas primeiro e os tamanhos sem variação no fim', async () => {
    abrir('/comparar')
    const l = await linhas()
    expect(l).toHaveLength(4)
    contem(l[0], /Sauvage/, /Eau de Toilette · 100 ml/, /75,00\s€/, /Loja A/, /0,75\s€\/ml/, /−17\s%/)
    contem(l[1], /Eau de Parfum · 100 ml/, /89,90\s€/, /−10\s%/)
    contem(l[2], /N°5/, /115,00\s€/, /Loja B/, /−4\s%/)
    contem(l[3], /Eau de Parfum · 60 ml/, /62,00\s€/)
    expect(l[3]).not.toMatch(/%/)
  })

  it('ordena por preço por ml', async () => {
    abrir('/comparar?ordem=preco_ml')
    const l = await linhas()
    expect(l.map((t) => t.match(/\d+,\d\d\s€\/ml/)?.[0].replace(/\s/, ' '))).toEqual([
      '0,75 €/ml', '0,90 €/ml', '1,03 €/ml', '1,15 €/ml',
    ])
  })

  it('ordena por nome', async () => {
    abrir('/comparar?ordem=nome')
    const l = await linhas()
    expect(l[0]).toMatch(/Chanel.*N°5/)
    expect(l[1]).toMatch(/Dior.*Sauvage.*Eau de Parfum · 60 ml/)
    expect(l[2]).toMatch(/Dior.*Sauvage.*Eau de Parfum · 100 ml/)
    expect(l[3]).toMatch(/Dior.*Sauvage.*Eau de Toilette · 100 ml/)
  })

  it('ignora uma ordem desconhecida', async () => {
    abrir('/comparar?ordem=xyz')
    const l = await linhas()
    expect(l[0]).toMatch(/Eau de Toilette · 100 ml/)
    expect(screen.getByRole('combobox', { name: 'Ordenar' })).toHaveValue('descida')
  })

  it('a ordem escolhida fica no endereço e cada linha leva à ficha', async () => {
    const router = abrir('/comparar')
    await linhas()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Ordenar' }), 'preco_ml')
    expect(router.state.location.search).toBe('?ordem=preco_ml')
    const lista = screen.getByRole('list', { name: 'Melhores preços' })
    expect(within(lista).getAllByRole('link')[0]).toHaveAttribute('href', '/perfume/dior-sauvage-edt')
  })

  it('mostra o aviso quando os preços estão parados', async () => {
    const c = catalogoComPrecos(new Date())
    c.recolha.publicadoEm = new Date(Date.now() - 40 * 3_600_000).toISOString()
    abrir('/comparar', c)
    expect(await screen.findByText(/^Os preços não são atualizados desde/)).toBeInTheDocument()
  })
})
