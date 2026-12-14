import { describe, expect, it } from 'vitest'
import { criarIndice, pesquisar } from './pesquisa'
import { catalogoExemplo } from './testes/exemplo'
import { criarVistas } from './vista'

const vistas = criarVistas(catalogoExemplo())
const indice = criarIndice(vistas)
const ids = (termo: string) => pesquisar(indice, termo).map((v) => v.perfume.id)

describe('pesquisar', () => {
  it('sem termo devolve todos pela ordem recebida', () => {
    expect(ids('')).toEqual(vistas.map((v) => v.perfume.id))
    expect(ids('   ')).toEqual(vistas.map((v) => v.perfume.id))
  })

  it('encontra pelo início da palavra', () => {
    expect(ids('sauvag').slice(0, 2).sort()).toEqual(['dior-sauvage-edp', 'dior-sauvage-edt'])
  })
  it('tolera erros de escrita em palavras longas', () => {
    expect(ids('sovage')).toEqual(expect.arrayContaining(['dior-sauvage-edp', 'dior-sauvage-edt']))
  })
  it('não tolera erros em palavras curtas', () => {
    expect(ids('oud')).toEqual(['tom-ford-oud-wood-edp'])
  })

  it('ignora apóstrofos e acentos (J’adore, Idôle, Sì)', () => {
    for (const t of ['jadore', 'j adore', 'J’adore', "J'adore"]) expect(ids(t)[0]).toBe('dior-jadore-edp')
    expect(ids('idole')[0]).toBe('lancome-idole-edp')
    expect(ids('si')[0]).toBe('armani-si-edp')
  })
  it('encontra N°5 escrito com ou sem símbolo', () => {
    expect(ids('n5')[0]).toBe('chanel-n5-edp')
    expect(ids('n°5')[0]).toBe('chanel-n5-edp')
    expect(ids('n 5')[0]).toBe('chanel-n5-edp')
  })
  it('encontra nomes de várias palavras escritos juntos', () => {
    expect(ids('bleudechanel')).toEqual(['chanel-bleu-de-chanel-edp'])
  })

  it('encontra pela marca', () => {
    expect(ids('dior').sort()).toEqual(['dior-jadore-edp', 'dior-sauvage-edp', 'dior-sauvage-edt'])
  })
  it('encontra pelas notas e pelos sinónimos das notas', () => {
    const comBergamota = ['acqua-di-parma-colonia-edc', 'dior-sauvage-edp', 'dior-sauvage-edt']
    expect(ids('bergamota').sort()).toEqual(comBergamota)
    expect(ids('bergamote').sort()).toEqual(comBergamota)
  })
  it('encontra pela concentração, por extenso ou abreviada', () => {
    expect(ids('sauvage edp')).toEqual(['dior-sauvage-edp'])
    expect(ids('sauvage eau de toilette')[0]).toBe('dior-sauvage-edt')
    expect(ids('sauvage eau de toilette')).not.toContain('dior-sauvage-edp')
  })
  it('exige que todas as palavras correspondam', () => {
    expect(ids('bleu chanel')).toEqual(['chanel-bleu-de-chanel-edp'])
  })

  it('põe o nome antes da marca e a marca antes das notas', () => {
    // «rosa»: só nas notas; «chanel»: no nome do Bleu de Chanel e na marca do N°5
    expect(ids('chanel')).toEqual(['chanel-bleu-de-chanel-edp', 'chanel-n5-edp'])
  })
  it('põe a correspondência exata antes da aproximada', () => {
    // «Savage» (perfume fictício) é exato; os dois Sauvage são aproximados
    expect(ids('savage')).toEqual(['marca-teste-savage-edt', 'dior-sauvage-edp', 'dior-sauvage-edt'])
    expect(ids('sauvage')).toEqual(['dior-sauvage-edp', 'dior-sauvage-edt', 'marca-teste-savage-edt'])
  })
})
