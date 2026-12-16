// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CatalogoPublicado } from '@core/dados/esquemas'
import { catalogoComPrecos } from '@core/precos/testes/exemplo'
import { ProvedorCatalogo } from '../dados/ContextoCatalogo'
import type { ResultadoCarga } from '../dados/repositorio'
import Gestao from './Gestao'

const ENDERECO = 'https://recolha.exemplo'

function abrir(servico: { endereco?: string; buscar?: typeof fetch } = { endereco: ENDERECO }, catalogo: CatalogoPublicado = catalogoComPrecos(new Date())) {
  const carregar = async (): Promise<ResultadoCarga> => ({ origem: 'rede', catalogo, obtidoEm: new Date().toISOString() })
  render(
    <ProvedorCatalogo carregar={carregar}>
      <MemoryRouter>
        <Gestao servico={servico} />
      </MemoryRouter>
    </ProvedorCatalogo>,
  )
}

const responde = (status: number, corpo: unknown) => vi.fn(async () => Response.json(corpo, { status })) as unknown as typeof fetch

async function itens(nome: string) {
  const lista = await screen.findByRole('list', { name: nome })
  return within(lista).getAllByRole('listitem').map((li) => li.textContent ?? '')
}
const comTexto = (linhas: string[], texto: string) => linhas.find((l) => l.includes(texto)) ?? ''

beforeEach(() => localStorage.clear())

describe('Gestão: estado da recolha', () => {
  it('mostra a última publicação, o último ciclo e uma linha por loja com o estado, as contagens e o último erro', async () => {
    abrir()
    expect(await screen.findByText(/^Última publicação:/)).toBeInTheDocument()
    expect(screen.getByText(/^Último ciclo:/)).toBeInTheDocument()
    const lojas = await itens('Lojas')
    expect(lojas).toHaveLength(5)
    expect(comTexto(lojas, 'Loja A')).toMatch(/Ativa/)
    expect(comTexto(lojas, 'Loja A')).toMatch(/5 com êxito · 1 com erro · 0 bloqueios/)
    expect(comTexto(lojas, 'Loja A')).toMatch(/HTTP 404/)
    expect(comTexto(lojas, 'Loja C')).toMatch(/Inativa/)
    expect(comTexto(lojas, 'Loja D')).toMatch(/Em pausa até \d{2}\/\d{2} às \d{2}:\d{2}/)
    expect(comTexto(lojas, 'Loja D')).toMatch(/1 bloqueio\b/)
    expect(comTexto(lojas, 'Loja M')).toMatch(/Só preços manuais/)
  })

  it('uma loja inativa aparece como «Inativa», mesmo que só aceite preços manuais', async () => {
    const catalogo = catalogoComPrecos(new Date())
    catalogo.lojas = [
      ...catalogo.lojas,
      {
        id: 'loja-x',
        nome: 'Loja X',
        site: 'https://x.exemplo/',
        pais: 'PT',
        moeda: 'EUR',
        conector: 'manual',
        ativa: false,
        intervaloHoras: 24,
        atrasoMinimoSegundos: 20,
      },
    ]
    abrir({ endereco: ENDERECO }, catalogo)
    const lojas = await itens('Lojas')
    expect(comTexto(lojas, 'Loja X')).toMatch(/Inativa/)
    expect(comTexto(lojas, 'Loja X')).not.toMatch(/Só preços manuais/)
  })

  it('lista as ofertas com erro, com o motivo, e as páginas por confirmar', async () => {
    abrir()
    const erros = await itens('Ofertas com erro')
    expect(comTexto(erros, 'Bleu de Chanel')).toBeTruthy()
    expect(erros.some((l) => /Loja A/.test(l) && /a página deixou de existir/.test(l))).toBe(true)
    expect(erros.some((l) => /Loja B/.test(l) && /a página não respondeu/.test(l))).toBe(true)
    expect(erros.some((l) => /Loja D/.test(l) && /a loja recusou o pedido/.test(l))).toBe(true)
    const porConfirmar = await itens('Páginas por confirmar')
    expect(porConfirmar.some((l) => /N°5/.test(l) && /ligação por confirmar/.test(l))).toBe(true)
    expect(porConfirmar.some((l) => /Loja D/.test(l) && /EAN diferente: 3348901250153/.test(l))).toBe(true)
  })
})

describe('Gestão: atualização manual', () => {
  it('sem chave, «Atualizar agora» fica desativado; com a chave guardada fica ativo; «Esquecer chave» limpa-a', async () => {
    abrir()
    const atualizar = await screen.findByRole('button', { name: 'Atualizar agora' })
    expect(atualizar).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Chave de atualização'), 'abc123')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(localStorage.getItem('pa.chaveAtualizacao')).toBe('abc123')
    expect(atualizar).toBeEnabled()
    await userEvent.click(screen.getByRole('button', { name: 'Esquecer chave' }))
    expect(localStorage.getItem('pa.chaveAtualizacao')).toBeNull()
    expect(atualizar).toBeDisabled()
  })

  it.each([
    [202, { aceite: true, ofertas: 17 }, 'Pedido aceite: 17 preços a verificar. A atualização demora 1 a 2 horas.'],
    [429, { erro: 'cedo', tentarDepoisDe: '2026-12-16T16:00:00.000Z' }, 'Já foi pedida uma atualização. Pode pedir outra depois das 16:00.'],
    [401, { erro: 'chave' }, 'A chave não está certa.'],
    [500, {}, 'Não foi possível contactar o serviço de recolha. Tente mais tarde.'],
  ])('resposta %i do serviço → mensagem certa', async (status, corpo, mensagem) => {
    localStorage.setItem('pa.chaveAtualizacao', 'abc123')
    abrir({ endereco: ENDERECO, buscar: responde(status, corpo) })
    await userEvent.click(await screen.findByRole('button', { name: 'Atualizar agora' }))
    expect(await screen.findByRole('status')).toHaveTextContent(mensagem)
  })

  it('sem o serviço configurado, diz que ainda não está configurado', async () => {
    localStorage.setItem('pa.chaveAtualizacao', 'abc123')
    abrir({ endereco: undefined })
    await userEvent.click(await screen.findByRole('button', { name: 'Atualizar agora' }))
    expect(await screen.findByRole('status')).toHaveTextContent('O serviço de recolha ainda não está configurado.')
  })
})
