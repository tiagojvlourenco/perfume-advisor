// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CatalogoPublicado } from '@core/dados/esquemas'
import { catalogoComPrecos } from '@core/precos/testes/exemplo'
import { PrecosPerfume } from './PrecosPerfume'

// Dezembro: Lisboa está em UTC+0, por isso as horas abaixo são as mesmas em UTC e em Lisboa.
const agora = new Date('2026-12-16T10:00:00.000Z')

function abrir(perfumeId: string, c: CatalogoPublicado = catalogoComPrecos(agora)) {
  const perfume = c.perfumes.find((p) => p.id === perfumeId)!
  render(<PrecosPerfume catalogo={c} perfume={perfume} agora={agora} />)
}

const tamanho = (nome: string) => screen.getByRole('group', { name: nome })

function linha(tamanhoNome: string, loja: string) {
  const itens = within(within(tamanho(tamanhoNome)).getByRole('list', { name: 'Lojas' })).getAllByRole('listitem')
  const item = itens.find((li) => within(li).queryByText(loja, { exact: true }))
  if (!item) throw new Error(`sem linha da ${loja}`)
  return item
}

describe('PrecosPerfume: estado de cada preço', () => {
  it('atualizado', () => {
    abrir('dior-sauvage-edp')
    const l = linha('Eau de Parfum · 100 ml', 'Loja A')
    expect(within(l).getByText('Atualizado · 16/12 às 08:00')).toBeInTheDocument()
    expect(l).toHaveTextContent('89,90 €')
    expect(l).toHaveTextContent('0,90 €/ml')
    expect(l).not.toHaveClass('text-texto-suave')
  })

  it('desatualizado, esbatido', () => {
    abrir('dior-sauvage-edp')
    const l = linha('Eau de Parfum · 60 ml', 'Loja B')
    expect(within(l).getByText('Desatualizado · verificado a 14/12/2026')).toBeInTheDocument()
    expect(l).toHaveTextContent('59,00 €')
    expect(l).toHaveClass('text-texto-suave')
  })

  it('esgotado', () => {
    abrir('dior-sauvage-edp')
    const l = linha('Eau de Parfum · 100 ml', 'Loja B')
    expect(within(l).getByText('Esgotado · 16/12 às 07:00')).toBeInTheDocument()
    expect(l).not.toHaveClass('text-texto-suave')
  })

  it('erro na consulta, com o último preço, o motivo e esbatido', () => {
    abrir('dior-sauvage-edp')
    const l = linha('Eau de Parfum · 100 ml', 'Loja D')
    expect(within(l).getByText('Erro na consulta · último preço a 15/12/2026')).toBeInTheDocument()
    expect(within(l).getByText('preço invulgar, a confirmar')).toBeInTheDocument()
    expect(l).toHaveTextContent('92,00 €')
    expect(l).toHaveClass('text-texto-suave')
  })

  it('erro na consulta sem nenhum preço anterior', () => {
    abrir('chanel-bleu-de-chanel-edp')
    const l = linha('Eau de Parfum · 100 ml', 'Loja D')
    expect(within(l).getByText('Erro na consulta')).toBeInTheDocument()
    expect(within(l).getByText('a loja recusou o pedido')).toBeInTheDocument()
    expect(l).not.toHaveTextContent('€')
  })

  it('fonte não verificada, sem preço', () => {
    abrir('dior-sauvage-edp')
    const l = linha('Eau de Parfum · 100 ml', 'Loja C')
    expect(within(l).getByText('Fonte não verificada')).toBeInTheDocument()
    expect(within(l).getByText('termos da loja por rever')).toBeInTheDocument()
    expect(l).not.toHaveTextContent('70,00 €')
  })

  it('inserido manualmente', () => {
    abrir('dior-sauvage-edp')
    const l = linha('Eau de Parfum · 100 ml', 'Loja M')
    expect(within(l).getByText('Inserido manualmente a 15/12/2026')).toBeInTheDocument()
    expect(l).toHaveTextContent('80,00 €')
  })

  it('ainda não verificado', () => {
    abrir('dior-jadore-edp')
    const l = linha('Eau de Parfum · 100 ml', 'Loja A')
    expect(within(l).getByText('Ainda não verificado')).toBeInTheDocument()
  })
})

describe('PrecosPerfume: tamanhos, melhor preço, ligações e histórico', () => {
  it('«Melhor preço» só no tamanho com ofertas que contam', () => {
    const c = catalogoComPrecos(agora)
    c.precosAtuais = c.precosAtuais.filter((e) => e.ofertaId !== 'loja-a-dior-sauvage-edp-60')
    abrir('dior-sauvage-edp', c)
    expect(within(tamanho('Eau de Parfum · 100 ml')).getByText(/^Melhor preço/)).toHaveTextContent('Melhor preço 89,90 € · 0,90 €/ml')
    expect(within(tamanho('Eau de Parfum · 60 ml')).queryByText(/Melhor preço/)).toBeNull()
  })

  it('mostra os tamanhos por volume e o formato quando não é o normal', () => {
    const c = catalogoComPrecos(agora)
    const p = c.perfumes.find((x) => x.id === 'dior-sauvage-edp')!
    p.variantes.push({ ...p.variantes[1]!, id: 'dior-sauvage-edp-300', volumeMl: 300, formato: 'recarga' })
    abrir('dior-sauvage-edp', c)
    const nomes = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(nomes).toEqual(['Eau de Parfum · 60 ml', 'Eau de Parfum · 100 ml', 'Eau de Parfum · 300 ml (recarga)'])
    expect(within(tamanho('Eau de Parfum · 300 ml (recarga)')).getByText('Ainda não há preços para este tamanho.')).toBeInTheDocument()
  })

  it('a ligação para a loja abre noutro separador, sem passar a origem', () => {
    abrir('dior-sauvage-edp')
    const a = within(linha('Eau de Parfum · 100 ml', 'Loja A')).getByRole('link', { name: /Ver na loja/ })
    expect(a).toHaveAttribute('href', 'https://loja-a.exemplo/p/dior-sauvage-edp-100')
    expect(a).toHaveAttribute('target', '_blank')
    expect(a).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('o histórico aberto mostra as mudanças, da mais recente, e o mínimo de 90 dias', async () => {
    abrir('dior-sauvage-edp')
    const grupo = tamanho('Eau de Parfum · 100 ml')
    await userEvent.click(within(grupo).getByText('Histórico'))
    const mudancas = within(within(grupo).getByRole('list', { name: 'Mudanças de preço' })).getAllByRole('listitem')
    expect(mudancas).toHaveLength(6)
    expect(mudancas[0]).toHaveTextContent('16/12/2026 · Loja B · Esgotado')
    expect(mudancas[1]).toHaveTextContent('15/12/2026 · Loja A · 89,90 €')
    expect(mudancas[2]).toHaveTextContent('11/12/2026 · Loja B · 85,00 €')
    expect(within(grupo).getByText('Mínimo dos últimos 90 dias: 85,00 € (Loja B, 11/12/2026)')).toBeInTheDocument()
  })

  it('sem histórico, não mostra a secção do histórico', () => {
    abrir('dior-jadore-edp')
    expect(within(tamanho('Eau de Parfum · 100 ml')).queryByText('Histórico')).toBeNull()
  })

  it('perfume sem ofertas mostra a frase antiga', () => {
    abrir('armani-si-edp')
    expect(screen.getByText('Ainda não há preços para este perfume.')).toBeInTheDocument()
    expect(screen.queryByRole('group')).toBeNull()
  })
})

describe('PrecosPerfume: «Atualizar preços deste perfume»', () => {
  const ENDERECO = 'https://recolha.exemplo'
  const botao = () => screen.queryByRole('button', { name: 'Atualizar preços deste perfume' })
  function abrirCom(servico: { endereco?: string; buscar?: typeof fetch }) {
    const c = catalogoComPrecos(agora)
    render(<PrecosPerfume catalogo={c} perfume={c.perfumes.find((p) => p.id === 'dior-sauvage-edp')!} agora={agora} servico={servico} />)
  }
  beforeEach(() => localStorage.clear())

  it('só aparece com a chave guardada e o serviço configurado', () => {
    abrirCom({ endereco: ENDERECO })
    expect(botao()).not.toBeInTheDocument()
  })

  it('não aparece sem o serviço configurado, mesmo com a chave', () => {
    localStorage.setItem('pa.chaveAtualizacao', 'abc123')
    abrirCom({ endereco: undefined })
    expect(botao()).not.toBeInTheDocument()
  })

  it('pede a atualização só deste perfume e mostra a resposta', async () => {
    localStorage.setItem('pa.chaveAtualizacao', 'abc123')
    const buscar = vi.fn(async () => Response.json({ aceite: true, ofertas: 1 }, { status: 202 }))
    abrirCom({ endereco: ENDERECO, buscar: buscar as unknown as typeof fetch })
    await userEvent.click(botao()!)
    expect(String((buscar.mock.calls[0] as unknown[])[0])).toBe('https://recolha.exemplo/atualizar?perfume=dior-sauvage-edp')
    expect(await screen.findByRole('status')).toHaveTextContent('Pedido aceite: 1 preço a verificar. A atualização demora poucos minutos.')
  })
})
