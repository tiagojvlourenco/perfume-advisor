// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Definicoes from './Definicoes'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.tema
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })),
  )
})
afterEach(() => vi.unstubAllGlobals())

it('muda e guarda o tema', async () => {
  render(
    <MemoryRouter>
      <Definicoes />
    </MemoryRouter>,
  )
  const grupo = within(screen.getByRole('group', { name: 'Tema' }))
  expect(grupo.getByRole('radio', { name: 'Automático' })).toBeChecked()

  await userEvent.click(grupo.getByRole('radio', { name: 'Escuro' }))
  expect(document.documentElement.dataset.tema).toBe('escuro')
  expect(localStorage.getItem('pa.tema')).toBe('escuro')

  await userEvent.click(grupo.getByRole('radio', { name: 'Automático' }))
  expect(document.documentElement.dataset.tema).toBe('claro')
  expect(localStorage.getItem('pa.tema')).toBeNull()
})

it('mostra a escolha guardada ao abrir', () => {
  localStorage.setItem('pa.tema', 'claro')
  render(
    <MemoryRouter>
      <Definicoes />
    </MemoryRouter>,
  )
  expect(screen.getByRole('radio', { name: 'Claro' })).toBeChecked()
})

it('tem a ligação para a gestão da recolha de preços', () => {
  render(
    <MemoryRouter>
      <Definicoes />
    </MemoryRouter>,
  )
  expect(screen.getByRole('link', { name: 'Gestão da recolha de preços' })).toHaveAttribute('href', '/gestao')
})
