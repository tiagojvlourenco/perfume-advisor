// Verificações entre ficheiros: substituem as chaves estrangeiras e as restrições de uma base de dados.
import { caminhoPerfume, FICHEIROS, type DadosFonte, type Problema } from './esquemas'

export function verificarIntegridade(d: DadosFonte): Problema[] {
  const problemas: Problema[] = []
  const assinalar = (ficheiro: string, mensagem: string) => problemas.push({ ficheiro, mensagem })

  function idsUnicos(ficheiro: string, lista: ReadonlyArray<{ id: string }>): Set<string> {
    const vistos = new Set<string>()
    for (const { id } of lista) {
      if (vistos.has(id)) assinalar(ficheiro, `id «${id}» repetido`)
      vistos.add(id)
    }
    return vistos
  }

  const marcas = idsUnicos(FICHEIROS.marcas, d.marcas)
  idsUnicos(FICHEIROS.linhas, d.linhas)
  const familias = idsUnicos(FICHEIROS.familias, d.familias)
  const acordes = idsUnicos(FICHEIROS.acordes, d.acordes)
  const notas = idsUnicos(FICHEIROS.notas, d.notas)
  const lojas = idsUnicos(FICHEIROS.lojas, d.lojas)
  const ofertas = idsUnicos(FICHEIROS.ofertas, d.ofertas)
  const linhas = new Map(d.linhas.map((l) => [l.id, l]))

  for (const l of d.linhas) {
    if (!marcas.has(l.marcaId)) assinalar(FICHEIROS.linhas, `linha «${l.id}»: marca «${l.marcaId}» não existe`)
  }
  for (const n of d.notas) {
    if (!acordes.has(n.acordeId)) assinalar(FICHEIROS.notas, `nota «${n.id}»: acorde «${n.acordeId}» não existe`)
  }

  const perfumes = new Set<string>()
  const variantes = new Map<string, string>() // id da variante → ficheiro do perfume
  const eans = new Map<string, string>() // EAN → id da variante
  for (const { ficheiro, perfume: p } of d.perfumes) {
    if (perfumes.has(p.id)) assinalar(ficheiro, `id «${p.id}» repetido`)
    perfumes.add(p.id)

    const esperado = caminhoPerfume(p)
    if (ficheiro !== esperado) assinalar(ficheiro, `o ficheiro devia ser ${esperado}`)
    if (!marcas.has(p.marcaId)) assinalar(ficheiro, `marca «${p.marcaId}» não existe`)

    if (p.linhaId) {
      const linha = linhas.get(p.linhaId)
      if (!linha) assinalar(ficheiro, `linha «${p.linhaId}» não existe`)
      else if (linha.marcaId !== p.marcaId) {
        assinalar(ficheiro, `linha «${linha.id}» é da marca «${linha.marcaId}», não de «${p.marcaId}»`)
      }
    }
    if (p.familia && !familias.has(p.familia.id)) assinalar(ficheiro, `família «${p.familia.id}» não existe`)
    if (p.notas) {
      const { saida, coracao, fundo, semPiramide } = p.notas
      for (const id of new Set([...saida, ...coracao, ...fundo, ...semPiramide])) {
        if (!notas.has(id)) assinalar(ficheiro, `nota «${id}» não existe`)
      }
    }

    for (const v of p.variantes) {
      const outro = variantes.get(v.id)
      if (outro !== undefined) assinalar(ficheiro, `variante «${v.id}» repetida (também em ${outro})`)
      else variantes.set(v.id, ficheiro)
      if (v.ean) {
        const comMesmoEan = eans.get(v.ean)
        if (comMesmoEan !== undefined) {
          assinalar(ficheiro, `EAN ${v.ean} repetido (variantes «${comMesmoEan}» e «${v.id}»)`)
        } else eans.set(v.ean, v.id)
      }
    }
  }

  const pares = new Set<string>()
  for (const o of d.ofertas) {
    const prefixo = `oferta «${o.id}»`
    if (!variantes.has(o.varianteId)) assinalar(FICHEIROS.ofertas, `${prefixo}: variante «${o.varianteId}» não existe`)
    if (!lojas.has(o.lojaId)) assinalar(FICHEIROS.ofertas, `${prefixo}: loja «${o.lojaId}» não existe`)
    const par = `${o.lojaId}\u0000${o.varianteId}`
    if (pares.has(par)) {
      assinalar(
        FICHEIROS.ofertas,
        `${prefixo}: a loja «${o.lojaId}» já tem uma oferta para a variante «${o.varianteId}»`,
      )
    }
    pares.add(par)
  }

  const estados = new Set<string>()
  for (const e of d.precosAtuais) {
    if (!ofertas.has(e.ofertaId)) assinalar(FICHEIROS.precosAtuais, `oferta «${e.ofertaId}» não existe`)
    if (estados.has(e.ofertaId)) assinalar(FICHEIROS.precosAtuais, `oferta «${e.ofertaId}» repetida`)
    estados.add(e.ofertaId)
  }
  for (const m of d.precosManuais) {
    if (!ofertas.has(m.ofertaId)) assinalar(FICHEIROS.precosManuais, `oferta «${m.ofertaId}» não existe`)
  }

  // O histórico (precos/historico/) e as execuções (execucoes/) NÃO são comparados com ofertas.json:
  // os ficheiros de anos anteriores podem referir ofertas que entretanto saíram, e isso é legítimo.
  // O mesmo vale para descoberta/resultado.json, escrito pelo serviço a partir de candidatos antigos.

  for (const c of d.candidatos) {
    const prefixo = `candidato «${c.url}»`
    if (!perfumes.has(c.perfumeId)) assinalar(FICHEIROS.candidatos, `${prefixo}: perfume «${c.perfumeId}» não existe`)
    if (!lojas.has(c.lojaId)) assinalar(FICHEIROS.candidatos, `${prefixo}: loja «${c.lojaId}» não existe`)
  }

  return problemas
}
