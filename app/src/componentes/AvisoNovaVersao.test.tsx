// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AvisoNovaVersao } from './AvisoNovaVersao'

const sw = vi.hoisted(() => ({
  precisa: false,
  fecharAviso: vi.fn(),
  atualizar: vi.fn(async (_recarregar?: boolean) => {}),
}))

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [sw.precisa, sw.fecharAviso],
    offlineReady: [false, () => {}],
    updateServiceWorker: sw.atualizar,
  }),
}))

beforeEach(() => {
  sw.precisa = false
  sw.fecharAviso.mockClear()
  sw.atualizar.mockClear()
})

describe('AvisoNovaVersao', () => {
  it('mostra o aviso e o botão quando há uma nova versão', () => {
    sw.precisa = true
    render(<AvisoNovaVersao />)
    expect(screen.getByText('Nova versão disponível')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Atualizar' })).toBeInTheDocument()
  })

  it('só atualiza quando se carrega em «Atualizar»', async () => {
    sw.precisa = true
    render(<AvisoNovaVersao />)
    expect(sw.atualizar).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar' }))
    expect(sw.atualizar).toHaveBeenCalledWith(true)
  })

  it('«Agora não» fecha o aviso sem atualizar', async () => {
    sw.precisa = true
    render(<AvisoNovaVersao />)
    await userEvent.click(screen.getByRole('button', { name: 'Agora não' }))
    expect(sw.fecharAviso).toHaveBeenCalledWith(false)
    expect(sw.atualizar).not.toHaveBeenCalled()
  })

  it('não mostra nada sem nova versão', () => {
    render(<AvisoNovaVersao />)
    expect(screen.queryByText('Nova versão disponível')).toBeNull()
  })
})
