// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
  render(<Definicoes />)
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
  render(<Definicoes />)
  expect(screen.getByRole('radio', { name: 'Claro' })).toBeChecked()
})
