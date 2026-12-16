import { useMemo, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ROTULO_CONCENTRACAO, ROTULO_FONTE, ROTULO_FORMATO, ROTULO_GENERO } from '@core/catalogo/rotulos'
import { criarVistas, type PerfumeVista } from '@core/catalogo/vista'
import type { CatalogoPublicado, Fonte, Nota } from '@core/dados/esquemas'
import { formatarData } from '@core/formatacao'
import { CartaoPerfume } from '../componentes/CartaoPerfume'
import { AvisoPrecosParados } from '../componentes/AvisoPrecosParados'
import { Ecra } from '../componentes/Ecra'
import { PrecosPerfume } from '../componentes/PrecosPerfume'
import { useCatalogo } from '../dados/ContextoCatalogo'

const NAO_DISPONIVEL = 'Informação não disponível'
const LISTA = 'grid gap-4 sm:grid-cols-[10rem_1fr] sm:gap-x-6 sm:gap-y-3'
const ROTULO = 'text-sm text-texto-suave sm:text-base'

export default function Ficha() {
  const { id } = useParams()
  const c = useCatalogo()
  const vista = useMemo(
    () => ('catalogo' in c ? criarVistas(c.catalogo).find((v) => v.perfume.id === id) : undefined),
    [c, id],
  )

  if ('estado' in c) {
    return (
      <p className="text-texto-suave" aria-busy="true">
        A carregar o catálogo…
      </p>
    )
  }
  if (!('catalogo' in c)) return null // sem dados: o aviso da FaixaLigacao explica
  if (!vista) {
    return (
      <Ecra titulo="Perfume não encontrado">
        <p className="mt-4 text-texto-suave">Este perfume não está no catálogo.</p>
        <Link to="/explorar" className="mt-6 inline-block border-b border-dourado pb-0.5 text-dourado">
          Ir para Explorar
        </Link>
      </Ecra>
    )
  }
  return <FichaPerfume vista={vista} catalogo={c.catalogo} />
}

function Voltar() {
  const location = useLocation()
  const navigate = useNavigate()
  const estilo = 'text-sm text-texto-suave transition-colors duration-200 hover:text-texto'
  // Chegou-se de dentro da app: voltar mantém a pesquisa e os filtros de Explorar.
  if (location.key !== 'default') {
    return (
      <button type="button" onClick={() => navigate(-1)} className={estilo}>
        <span aria-hidden="true">‹ </span>Voltar
      </button>
    )
  }
  return (
    <Link to="/explorar" aria-label="Ir para Explorar" className={estilo}>
      <span aria-hidden="true">‹ </span>Explorar
    </Link>
  )
}

function Seccao({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-linha py-6">
      <h2 id={id} className="mb-3 text-sm tracking-wide text-texto-suave uppercase">
        {titulo}
      </h2>
      {children}
    </section>
  )
}

const nomes = (ids: string[], notas: Map<string, Nota>) =>
  ids.flatMap((i) => notas.get(i)?.nome ?? []).join(', ')

function FichaPerfume({ vista, catalogo }: { vista: PerfumeVista; catalogo: CatalogoPublicado }) {
  const { perfume, marca, familia } = vista
  const notasPorId = new Map(vista.notas.map((n) => [n.id, n]))
  const piramide = perfume.notas
  const camadas = piramide
    ? ([
        ['Saída', piramide.saida],
        ['Coração', piramide.coracao],
        ['Fundo', piramide.fundo],
        ['Notas principais', piramide.semPiramide],
      ] as const).filter(([, ids]) => ids.length > 0)
    : []

  const tamanhos = [...perfume.variantes].sort((a, b) => a.volumeMl - b.volumeMl || a.formato.localeCompare(b.formato))
  const subtitulo = [ROTULO_CONCENTRACAO[perfume.concentracao], ROTULO_GENERO[perfume.genero], familia?.nome]
    .filter(Boolean)
    .join(' · ')
  const perfumistas = perfume.perfumistas?.nomes ?? []
  const agora = new Date()
  const idsVariantes = new Set(perfume.variantes.map((v) => v.id))
  const temOfertas = catalogo.ofertas.some((o) => idsVariantes.has(o.varianteId))

  return (
    <article>
      <Voltar />
      <div className="mt-5 grid gap-8 md:grid-cols-[16rem_1fr] md:items-end">
        <CartaoPerfume vista={vista} nivel="destaque" />
        <div className="min-w-0">
          <p className="text-sm font-medium tracking-[0.18em] text-texto-suave uppercase">{marca.nome}</p>
          <h1 className="mt-1 font-titulo text-4xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere] md:text-5xl">
            {perfume.nome}
          </h1>
          <p className="mt-2 text-texto-suave">{subtitulo}</p>
          {perfume.descricao && <p className="mt-5 max-w-prose text-[17px] leading-relaxed">{perfume.descricao.texto}</p>}
        </div>
      </div>

      <div className="mt-8">
        <Seccao id="ficha-notas" titulo="Notas olfativas">
          {camadas.length === 0 ? (
            <p>{NAO_DISPONIVEL}</p>
          ) : (
            <dl className={LISTA}>
              {camadas.map(([rotulo, ids]) => (
                <div key={rotulo} className="sm:contents">
                  <dt className={ROTULO}>{rotulo}</dt>
                  <dd>{nomes(ids, notasPorId)}</dd>
                </div>
              ))}
            </dl>
          )}
        </Seccao>

        <Seccao id="ficha-tamanhos" titulo="Tamanhos">
          <ul className="flex flex-wrap gap-2">
            {tamanhos.map((v) => {
              const formato = ROTULO_FORMATO[v.formato]
              return (
                <li key={v.id} className="rounded-full border border-linha px-3.5 py-1.5 text-sm">
                  {`${v.volumeMl} ml${formato ? ` (${formato})` : ''}`}
                </li>
              )
            })}
          </ul>
        </Seccao>

        <Seccao id="ficha-tecnica" titulo="Ficha técnica">
          <dl className={LISTA}>
            <div className="sm:contents">
              <dt className={ROTULO}>Família olfativa</dt>
              <dd>{familia?.nome ?? NAO_DISPONIVEL}</dd>
            </div>
            <div className="sm:contents">
              <dt className={ROTULO}>Ano de lançamento</dt>
              <dd>{perfume.anoLancamento?.valor ?? NAO_DISPONIVEL}</dd>
            </div>
            <div className="sm:contents">
              <dt className={ROTULO}>{perfumistas.length > 1 ? 'Perfumistas' : 'Perfumista'}</dt>
              <dd>{perfumistas.length > 0 ? perfumistas.join(', ') : NAO_DISPONIVEL}</dd>
            </div>
          </dl>
        </Seccao>

        <Seccao id="ficha-estacao" titulo="Estação e ocasiões">
          <p>{NAO_DISPONIVEL}</p>
        </Seccao>
        <Seccao id="ficha-fixacao" titulo="Fixação e projeção">
          <p>{NAO_DISPONIVEL}</p>
        </Seccao>
        <Seccao id="ficha-precos" titulo="Preços">
          {temOfertas && <AvisoPrecosParados catalogo={catalogo} agora={agora} />}
          <PrecosPerfume catalogo={catalogo} perfume={perfume} agora={agora} />
        </Seccao>
        <Seccao id="ficha-semelhantes" titulo="Perfumes semelhantes">
          <p>{NAO_DISPONIVEL}</p>
        </Seccao>

        <Seccao id="ficha-fontes" titulo="Fontes">
          <ul className="space-y-3 text-sm">
            {fontesDe(vista).map((f) => (
              <li key={f.chave}>
                <span className="font-medium">{ROTULO_FONTE[f.fonte.tipo]}</span>
                {' — '}
                <a
                  href={f.fonte.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-b border-dourado text-dourado"
                >
                  {dominio(f.fonte.url)}
                </a>
                <span className="text-texto-suave">
                  {' · '}consultada em {formatarData(f.fonte.consultadaEm)}
                  {' · '}usada para: {f.usos.join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </Seccao>
      </div>
    </article>
  )
}

function dominio(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '')
}

/** Cada fonte diferente uma vez, com os blocos da ficha que suporta. */
function fontesDe({ perfume }: PerfumeVista): Array<{ chave: string; fonte: Fonte; usos: string[] }> {
  const usos: Array<[string, Fonte | undefined]> = [
    ['resumo', perfume.descricao?.fonte],
    ['família', perfume.familia?.fonte],
    ['ano de lançamento', perfume.anoLancamento?.fonte],
    ['perfumistas', perfume.perfumistas?.fonte],
    ['notas', perfume.notas?.fonte],
    ...perfume.variantes.map((v): [string, Fonte] => ['tamanhos', v.fonte]),
  ]
  const porChave = new Map<string, { chave: string; fonte: Fonte; usos: string[] }>()
  for (const [uso, fonte] of usos) {
    if (!fonte) continue
    const chave = `${fonte.tipo}|${fonte.url}|${fonte.consultadaEm}`
    const entrada = porChave.get(chave) ?? { chave, fonte, usos: [] }
    if (!entrada.usos.includes(uso)) entrada.usos.push(uso)
    porChave.set(chave, entrada)
  }
  return [...porChave.values()]
}
