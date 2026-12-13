// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  aplicarTema,
  guardarPreferenciaTema,
  iniciarTema,
  lerPreferenciaTema,
  resolverTema,
} from './tema'

function simularSistema(escuroInicial: boolean) {
  const ouvintes: Array<(e: { matches: boolean }) => void> = []
  const consulta = {
    matches: escuroInicial,
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_: string, f: (e: { matches: boolean }) => void) => ouvintes.push(f),
    removeEventListener: (_: string, f: (e: { matches: boolean }) => void) => {
      const i = ouvintes.indexOf(f)
      if (i >= 0) ouvintes.splice(i, 1)
    },
  }
  vi.stubGlobal('matchMedia', vi.fn(() => consulta))
  return {
    mudar(escuro: boolean) {
      consulta.matches = escuro
      for (const f of [...ouvintes]) f({ matches: escuro })
    },
    ouvintes,
  }
}

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.tema
})
afterEach(() => vi.unstubAllGlobals())

describe('resolverTema', () => {
  it('automático segue o sistema', () => {
    expect(resolverTema('automatico', true)).toBe('escuro')
    expect(resolverTema('automatico', false)).toBe('claro')
  })
  it('escolha manual ignora o sistema', () => {
    expect(resolverTema('claro', true)).toBe('claro')
    expect(resolverTema('escuro', false)).toBe('escuro')
  })
})

describe('preferência guardada', () => {
  it('valor inválido conta como automático', () => {
    localStorage.setItem('pa.tema', 'roxo')
    expect(lerPreferenciaTema()).toBe('automatico')
  })
  it('sem valor conta como automático', () => {
    expect(lerPreferenciaTema()).toBe('automatico')
  })
  it('guarda e lê a escolha', () => {
    guardarPreferenciaTema('escuro')
    expect(localStorage.getItem('pa.tema')).toBe('escuro')
    expect(lerPreferenciaTema()).toBe('escuro')
  })
})

describe('aplicarTema', () => {
  it('marca o documento e a cor do sistema', () => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)
    aplicarTema('escuro')
    expect(document.documentElement.dataset.tema).toBe('escuro')
    expect(meta.content).toBe('#0F0F0E')
    aplicarTema('claro')
    expect(meta.content).toBe('#FAF8F4')
    meta.remove()
  })
})

describe('iniciarTema', () => {
  it('em automático acompanha a mudança do sistema', () => {
    const sistema = simularSistema(false)
    const parar = iniciarTema()
    expect(document.documentElement.dataset.tema).toBe('claro')
    sistema.mudar(true)
    expect(document.documentElement.dataset.tema).toBe('escuro')
    parar()
    expect(sistema.ouvintes).toHaveLength(0)
  })
  it('com escolha manual não muda com o sistema', () => {
    guardarPreferenciaTema('claro')
    const sistema = simularSistema(false)
    iniciarTema()
    sistema.mudar(true)
    expect(document.documentElement.dataset.tema).toBe('claro')
  })
})
