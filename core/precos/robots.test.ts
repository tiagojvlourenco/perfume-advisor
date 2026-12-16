import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { robotsPermite } from './robots'

const robots = (loja: string) => readFileSync(new URL(`./testes/robots/${loja}.txt`, import.meta.url), 'utf8')

describe('robotsPermite (ficheiros reais de 15/12/2026)', () => {
  it('Perfumes & Companhia: produto permitido, pesquisa proibida', () => {
    const r = robots('perfumes-companhia')
    expect(robotsPermite(r, 'https://www.perfumesecompanhia.pt/pt/dior-sauvage-eau-de-parfum/407225.html')).toBe(true)
    expect(robotsPermite(r, 'https://www.perfumesecompanhia.pt/pt/pesquisa/?q=dior')).toBe(false)
  })
  it('Sephora: a página do N°5 proibida, mesmo codificada', () => {
    const r = robots('sephora')
    expect(robotsPermite(r, 'https://www.sephora.pt/p/n%C2%B05---eau-de-parfum-P96315.html')).toBe(false)
    expect(robotsPermite(r, 'https://www.sephora.pt/p/sauvage---eau-de-parfum-P2300011.html')).toBe(true)
  })
  it('El Corte Inglés proíbe /api; Wells proíbe a pesquisa', () => {
    const eci = robots('el-corte-ingles')
    expect(robotsPermite(eci, 'https://www.elcorteingles.pt/api/produtos/1')).toBe(false)
    expect(robotsPermite(eci, 'https://www.elcorteingles.pt/perfumaria/A12345-dior-sauvage/')).toBe(true)
    const wells = robots('wells')
    expect(robotsPermite(wells, 'https://wells.pt/resultados-pesquisa-wells?q=dior')).toBe(false)
    expect(robotsPermite(wells, 'https://wells.pt/dior-sauvage-eau-de-toilette-100ml-123456.html')).toBe(true)
  })
  it('robots vazio permite tudo', () => {
    expect(robotsPermite('', 'https://x.pt/a')).toBe(true)
  })
})

describe('robotsPermite (ficheiros reais de 16/12/2026)', () => {
  it('Primor (pt.primor.eu, fins de linha CRLF): produto permitido; ordenação, pesquisa e checkout proibidos', () => {
    const r = robots('primor')
    expect(robotsPermite(r, 'https://pt.primor.eu/pt_pt/calvin-klein-ck-one-colonia-unisex-111565.html')).toBe(true)
    expect(robotsPermite(r, 'https://pt.primor.eu/pt_pt/perfumes?orderby=price')).toBe(false)
    expect(robotsPermite(r, 'https://pt.primor.eu/pt_pt/catalogsearch/result/?query=dior')).toBe(false)
    expect(robotsPermite(r, 'https://pt.primor.eu/pt_pt/checkout/cart/')).toBe(false)
  })
  it('Notino: produto permitido; /api/, carrinho e imagens proibidos', () => {
    const r = robots('notino')
    expect(robotsPermite(r, 'https://www.notino.pt/hermes/un-jardin-sur-le-nil-eau-de-toilette-unissexo/p-80857/')).toBe(true)
    expect(robotsPermite(r, 'https://www.notino.pt/api/produtos/1')).toBe(false)
    expect(robotsPermite(r, 'https://www.notino.pt/cart/1')).toBe(false)
    expect(robotsPermite(r, 'https://www.notino.pt/imagens/frasco.jpg')).toBe(false)
  })
})

describe('robotsPermite (regras)', () => {
  it('o grupo com o nome do agente substitui o grupo *', () => {
    const r = 'User-agent: *\nDisallow: /\n\nUser-agent: PerfumeAdvisor\nDisallow: /privado\n'
    expect(robotsPermite(r, 'https://x.pt/p/1')).toBe(true)
    expect(robotsPermite(r, 'https://x.pt/privado/1')).toBe(false)
    expect(robotsPermite(r, 'https://x.pt/p/1', 'OutroRobo')).toBe(false)
  })
  it('a regra mais longa ganha e Allow ganha nos empates', () => {
    const r = 'User-agent: *\nDisallow: /p/\nAllow: /p/publico\nDisallow: /q\nAllow: /q\n'
    expect(robotsPermite(r, 'https://x.pt/p/privado')).toBe(false)
    expect(robotsPermite(r, 'https://x.pt/p/publico/1')).toBe(true)
    expect(robotsPermite(r, 'https://x.pt/q/1')).toBe(true)
  })
  it('aceita * e $ e ignora comentários e Disallow vazio', () => {
    const r = 'User-agent: * # todos\nDisallow: /*.pdf$\nDisallow:\nDisallow: /*?sort=\n'
    expect(robotsPermite(r, 'https://x.pt/a/b.pdf')).toBe(false)
    expect(robotsPermite(r, 'https://x.pt/a/b.pdf?x=1')).toBe(true)
    expect(robotsPermite(r, 'https://x.pt/lista?sort=preco')).toBe(false)
    expect(robotsPermite(r, 'https://x.pt/lista')).toBe(true)
  })
})
