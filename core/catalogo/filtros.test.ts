import { describe, expect, it } from 'vitest'
import { FILTROS_VAZIOS, contarOpcoes, filtrar, ordenar, type Filtros } from './filtros'
import { catalogoExemplo } from './testes/exemplo'
import { criarVistas } from './vista'

const vistas = criarVistas(catalogoExemplo())
const ids = (vs: typeof vistas) => vs.map((v) => v.perfume.id)
const com = (f: Partial<Filtros>): Filtros => ({ ...FILTROS_VAZIOS, ...f })

describe('filtrar', () => {
  it('sem filtros devolve todos', () => {
    expect(filtrar(vistas, FILTROS_VAZIOS)).toEqual(vistas)
  })
  it('dentro da mesma faceta junta as opções («ou»)', () => {
    const r = filtrar(vistas, com({ genero: ['masculino', 'unissexo'] }))
    expect(r.every((v) => v.perfume.genero !== 'feminino')).toBe(true)
    expect(r).toHaveLength(vistas.filter((v) => v.perfume.genero !== 'feminino').length)
  })
  it('entre facetas exige todas («e»)', () => {
    expect(ids(filtrar(vistas, com({ genero: ['masculino'], marca: ['dior'] }))).sort()).toEqual([
      'dior-sauvage-edp',
      'dior-sauvage-edt',
    ])
  })
  it('a nota conta em qualquer camada da pirâmide', () => {
    expect(ids(filtrar(vistas, com({ nota: ['bergamota'] }))).sort()).toEqual([
      'acqua-di-parma-colonia-edc',
      'dior-sauvage-edp',
      'dior-sauvage-edt',
    ])
  })
  it('filtra pela família e pela concentração', () => {
    expect(ids(filtrar(vistas, com({ familia: ['floral'], concentracao: ['eau_de_parfum'] }))).sort()).toEqual([
      'chanel-n5-edp',
      'dior-jadore-edp',
      'lancome-idole-edp',
    ])
  })
})

describe('contarOpcoes', () => {
  it('ignora a própria faceta ao contar', () => {
    const c = contarOpcoes(vistas, com({ genero: ['masculino'] }), 'genero')
    expect(c.get('feminino')).toBe(4)
    expect(c.get('masculino')).toBe(4)
  })
  it('aplica as outras facetas ao contar', () => {
    const c = contarOpcoes(vistas, com({ genero: ['masculino'] }), 'marca')
    expect(c.get('dior')).toBe(2)
    expect(c.get('armani')).toBeUndefined()
  })
  it('conta cada nota uma vez por perfume', () => {
    expect(contarOpcoes(vistas, FILTROS_VAZIOS, 'nota').get('bergamota')).toBe(3)
  })
})

describe('ordenar', () => {
  it('por nome, e com o mesmo nome pela concentração', () => {
    const r = ids(ordenar(vistas, 'nome'))
    expect(r.slice(0, 3)).toEqual(['chanel-bleu-de-chanel-edp', 'acqua-di-parma-colonia-edc', 'lancome-idole-edp'])
    expect(r.indexOf('dior-sauvage-edp')).toBe(r.indexOf('dior-sauvage-edt') - 1)
  })
  it('por marca e depois pelo nome', () => {
    const r = ids(ordenar(vistas, 'marca'))
    expect(r[0]).toBe('acqua-di-parma-colonia-edc')
    expect(r.slice(4, 7)).toEqual(['dior-jadore-edp', 'dior-sauvage-edp', 'dior-sauvage-edt'])
  })
  it('por relevância mantém a ordem recebida', () => {
    const invertida = [...vistas].reverse()
    expect(ordenar(invertida, 'relevancia')).toEqual(invertida)
  })
  it('não altera a lista recebida', () => {
    const copia = [...vistas]
    ordenar(vistas, 'marca')
    expect(vistas).toEqual(copia)
  })
})
