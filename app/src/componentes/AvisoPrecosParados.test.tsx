// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { catalogoComPrecos } from '@core/precos/testes/exemplo'
import { AvisoPrecosParados } from './AvisoPrecosParados'

const agora = new Date('2026-12-16T10:00:00.000Z')
const ha = (horas: number) => new Date(agora.getTime() - horas * 3_600_000).toISOString()

function abrir(publicadoEm: string | undefined) {
  const c = catalogoComPrecos(agora)
  c.recolha.publicadoEm = publicadoEm
  render(<AvisoPrecosParados catalogo={c} agora={agora} />)
}

describe('AvisoPrecosParados', () => {
  it('aparece quando a última publicação tem mais de 36 h', () => {
    abrir(ha(37))
    expect(screen.getByText('Os preços não são atualizados desde 14/12 às 21:00.')).toBeInTheDocument()
  })

  it('não aparece com 35 h', () => {
    abrir(ha(35))
    expect(screen.queryByText(/Os preços/)).toBeNull()
  })

  it('sem nenhuma publicação diz que os preços ainda não foram atualizados', () => {
    abrir(undefined)
    expect(screen.getByText('Os preços ainda não foram atualizados.')).toBeInTheDocument()
  })

  it('não aparece sem ofertas automáticas', () => {
    const c = catalogoComPrecos(agora)
    c.ofertas = c.ofertas.filter((o) => o.origem === 'manual')
    c.recolha.publicadoEm = undefined
    render(<AvisoPrecosParados catalogo={c} agora={agora} />)
    expect(screen.queryByText(/Os preços/)).toBeNull()
  })
})
