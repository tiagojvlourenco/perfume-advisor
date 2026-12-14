import { describe, expect, it } from 'vitest'
import { verificarIntegridade } from '../dados/integridade'
import { dadosExemploCatalogo, catalogoExemplo } from './testes/exemplo'
import { criarVistas } from './vista'

describe('catálogo de exemplo', () => {
  it('é íntegro', () => {
    expect(verificarIntegridade(dadosExemploCatalogo())).toEqual([])
  })
})

describe('criarVistas', () => {
  const vistas = criarVistas(catalogoExemplo())
  const vista = (id: string) => vistas.find((v) => v.perfume.id === id)!

  it('cria uma vista por perfume publicado', () => {
    expect(vistas).toHaveLength(catalogoExemplo().perfumes.length)
  })
  it('liga marca, linha e família pelos ids', () => {
    const v = vista('dior-sauvage-edp')
    expect(v.marca.nome).toBe('Dior')
    expect(v.linha?.nome).toBe('Sauvage')
    expect(v.familia?.nome).toBe('Amadeirada')
  })
  it('deixa a família por definir quando o perfume não a tem', () => {
    expect(vista('armani-si-edp').familia).toBeUndefined()
  })
  it('junta as notas pela ordem saída, coração, fundo, sem repetir', () => {
    expect(vista('dior-sauvage-edp').notas.map((n) => n.id)).toEqual(['bergamota', 'lavanda', 'baunilha'])
    expect(vista('acqua-di-parma-colonia-edc').notas.map((n) => n.id)).toEqual(['bergamota', 'limao'])
  })
})
