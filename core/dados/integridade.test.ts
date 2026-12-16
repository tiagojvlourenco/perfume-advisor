import { describe, expect, it } from 'vitest'
import type { DadosFonte } from './esquemas'
import { verificarIntegridade } from './integridade'
import { dadosExemplo, perfumeExemplo } from './testes/exemplo'

function mensagens(alterar: (d: DadosFonte) => void): string[] {
  const d = dadosExemplo()
  alterar(d)
  return verificarIntegridade(d).map((p) => `${p.ficheiro}: ${p.mensagem}`)
}

describe('verificarIntegridade', () => {
  it('não encontra problemas em dados coerentes', () => {
    expect(verificarIntegridade(dadosExemplo())).toEqual([])
  })

  it('deteta ids repetidos numa coleção', () => {
    expect(mensagens((d) => d.marcas.push({ id: 'marca-a', nome: 'Outra' }))).toContain(
      'catalogo/marcas.json: id «marca-a» repetido',
    )
  })

  it('deteta perfumes com o mesmo id', () => {
    const r = mensagens((d) =>
      d.perfumes.push({
        ficheiro: 'catalogo/perfumes/marca-a/marca-a-perfume-1-edp.json',
        perfume: perfumeExemplo({ variantes: [] }),
      }),
    )
    expect(r.some((m) => m.includes('id «marca-a-perfume-1-edp» repetido'))).toBe(true)
  })

  it('deteta ids de variante repetidos em perfumes diferentes', () => {
    const r = mensagens((d) => {
      const outro = perfumeExemplo({ id: 'marca-a-perfume-1-edt', concentracao: 'eau_de_toilette' })
      outro.variantes = [{ ...outro.variantes[0]!, ean: undefined }]
      d.perfumes.push({ ficheiro: 'catalogo/perfumes/marca-a/marca-a-perfume-1-edt.json', perfume: outro })
    })
    expect(r.some((m) => m.includes('variante «marca-a-perfume-1-edp-100» repetida'))).toBe(true)
  })

  it('deteta a linha que aponta para uma marca inexistente', () => {
    expect(mensagens((d) => (d.linhas[0]!.marcaId = 'dior'))).toContain(
      'catalogo/linhas.json: linha «perfume-1»: marca «dior» não existe',
    )
  })

  it('deteta a nota que aponta para um acorde inexistente', () => {
    expect(mensagens((d) => (d.notas[0]!.acordeId = 'verde'))).toContain(
      'catalogo/notas.json: nota «bergamota»: acorde «verde» não existe',
    )
  })

  it('deteta referências inexistentes num perfume', () => {
    const f = 'catalogo/perfumes/marca-a/marca-a-perfume-1-edp.json'
    const r = mensagens((d) => {
      const p = d.perfumes[0]!.perfume
      p.linhaId = 'sem-linha'
      p.familia = { id: 'sem-familia', fonte: p.descricao!.fonte }
      p.notas!.coracao = ['sem-nota']
    })
    expect(r).toContain(`${f}: linha «sem-linha» não existe`)
    expect(r).toContain(`${f}: família «sem-familia» não existe`)
    expect(r).toContain(`${f}: nota «sem-nota» não existe`)
  })

  it('deteta o perfume cuja marca não existe', () => {
    const r = mensagens((d) => {
      d.perfumes[0]!.perfume.marcaId = 'dior'
      d.perfumes[0]!.ficheiro = 'catalogo/perfumes/dior/marca-a-perfume-1-edp.json'
    })
    expect(r).toContain('catalogo/perfumes/dior/marca-a-perfume-1-edp.json: marca «dior» não existe')
  })

  it('deteta a linha que pertence a outra marca', () => {
    const r = mensagens((d) => {
      d.marcas.push({ id: 'marca-b', nome: 'Marca B' })
      d.linhas[0]!.marcaId = 'marca-b'
    })
    expect(r).toContain(
      'catalogo/perfumes/marca-a/marca-a-perfume-1-edp.json: linha «perfume-1» é da marca «marca-b», não de «marca-a»',
    )
  })

  it('deteta ofertas com variante ou loja inexistentes', () => {
    const r = mensagens((d) => {
      d.ofertas[0]!.varianteId = 'sem-variante'
      d.ofertas[0]!.lojaId = 'sem-loja'
    })
    expect(r).toContain('ofertas.json: oferta «loja-a-marca-a-perfume-1-edp-100»: variante «sem-variante» não existe')
    expect(r).toContain('ofertas.json: oferta «loja-a-marca-a-perfume-1-edp-100»: loja «sem-loja» não existe')
  })

  it('deteta preços de ofertas inexistentes', () => {
    const r = mensagens((d) => {
      d.precosAtuais[0]!.ofertaId = 'sem-oferta'
      d.precosManuais[0]!.ofertaId = 'sem-oferta'
    })
    expect(r).toContain('precos/atual.json: oferta «sem-oferta» não existe')
    expect(r).toContain('precos/manuais.json: oferta «sem-oferta» não existe')
  })

  it('deteta dois estados de preço para a mesma oferta', () => {
    expect(mensagens((d) => d.precosAtuais.push({ ...d.precosAtuais[0]! }))).toContain(
      'precos/atual.json: oferta «loja-a-marca-a-perfume-1-edp-100» repetida',
    )
  })

  it('deteta a mesma loja com duas ofertas para a mesma variante', () => {
    const r = mensagens((d) => d.ofertas.push({ ...d.ofertas[0]!, id: 'outra-oferta' }))
    expect(r).toContain(
      'ofertas.json: oferta «outra-oferta»: a loja «loja-a» já tem uma oferta para a variante «marca-a-perfume-1-edp-100»',
    )
  })

  it('deteta o mesmo EAN em duas variantes', () => {
    const r = mensagens((d) => {
      const p = d.perfumes[0]!.perfume
      p.variantes.push({ ...p.variantes[0]!, id: 'marca-a-perfume-1-edp-100-recarga', formato: 'recarga' })
    })
    expect(r).toContain(
      'catalogo/perfumes/marca-a/marca-a-perfume-1-edp.json: EAN 3348901250153 repetido (variantes «marca-a-perfume-1-edp-100» e «marca-a-perfume-1-edp-100-recarga»)',
    )
  })

  it('assinala candidato com perfume ou loja inexistente', () => {
    const r = mensagens((d) => d.candidatos.push({ perfumeId: 'x', lojaId: 'y', url: 'https://y.exemplo/p/1' }))
    expect(r).toContain('descoberta/candidatos.json: candidato «https://y.exemplo/p/1»: perfume «x» não existe')
    expect(r).toContain('descoberta/candidatos.json: candidato «https://y.exemplo/p/1»: loja «y» não existe')
  })

  it('não verifica o histórico contra as ofertas atuais', () => {
    const r = mensagens((d) =>
      d.historico.push({ ofertaId: 'oferta-que-saiu', desde: '2025-01-01T03:00:00.000Z', disponibilidade: 'esgotado' }),
    )
    expect(r).toEqual([])
  })

  it('deteta o ficheiro do perfume fora do sítio', () => {
    const r = mensagens((d) => (d.perfumes[0]!.ficheiro = 'catalogo/perfumes/outra/x.json'))
    expect(r).toContain(
      'catalogo/perfumes/outra/x.json: o ficheiro devia ser catalogo/perfumes/marca-a/marca-a-perfume-1-edp.json',
    )
  })
})
