import { describe, expect, it } from 'vitest'
import { escreverEstado, lerEstado, type EstadoExplorar } from './endereco'
import { FILTROS_VAZIOS } from './filtros'
import { catalogoExemplo } from './testes/exemplo'

const c = catalogoExemplo()
const ler = (q: string) => lerEstado(new URLSearchParams(q), c)

describe('lerEstado', () => {
  it('lê o termo, os filtros e a ordem', () => {
    expect(ler('q=sauvag&genero=masculino&marca=dior&ordem=marca')).toEqual({
      termo: 'sauvag',
      filtros: { ...FILTROS_VAZIOS, genero: ['masculino'], marca: ['dior'] },
      ordem: 'marca',
    })
  })
  it('ignora valores desconhecidos', () => {
    expect(ler('q=sauvag&genero=masculino&genero=foo&marca=inexistente&familia=x&nota=y&concentracao=z&ordem=xyz')).toEqual({
      termo: 'sauvag',
      filtros: { ...FILTROS_VAZIOS, genero: ['masculino'] },
      ordem: 'relevancia',
    })
  })
  it('sem termo nem ordem ordena por nome', () => {
    expect(ler('').ordem).toBe('nome')
  })
  it('sem termo não aceita a ordem por relevância', () => {
    expect(ler('ordem=relevancia').ordem).toBe('nome')
  })
  it('não repete valores', () => {
    expect(ler('genero=masculino&genero=masculino').filtros.genero).toEqual(['masculino'])
  })
})

describe('escreverEstado', () => {
  it('omite o que está vazio e a ordem por omissão', () => {
    expect(escreverEstado({ termo: '', filtros: FILTROS_VAZIOS, ordem: 'nome' }).toString()).toBe('')
    expect(escreverEstado({ termo: 'dior', filtros: FILTROS_VAZIOS, ordem: 'relevancia' }).toString()).toBe('q=dior')
  })
  it('é o inverso de lerEstado', () => {
    const e: EstadoExplorar = {
      termo: 'bleu de',
      filtros: { ...FILTROS_VAZIOS, genero: ['masculino', 'unissexo'], familia: ['amadeirada'], nota: ['cedro'] },
      ordem: 'marca',
    }
    expect(lerEstado(escreverEstado(e), c)).toEqual(e)
  })
})
