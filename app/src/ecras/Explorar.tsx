import { useCallback, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { escreverEstado, lerEstado, ordemPorOmissao, type EstadoExplorar } from '@core/catalogo/endereco'
import {
  FACETAS,
  FILTROS_VAZIOS,
  contarOpcoes,
  filtrar,
  ordenar,
  valoresDe,
  type Faceta,
  type Ordem,
} from '@core/catalogo/filtros'
import { criarIndice, pesquisar } from '@core/catalogo/pesquisa'
import { ROTULO_CONCENTRACAO, ROTULO_GENERO } from '@core/catalogo/rotulos'
import { criarVistas } from '@core/catalogo/vista'
import type { CatalogoPublicado } from '@core/dados/esquemas'
import { CartaoPerfume } from '../componentes/CartaoPerfume'
import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'
import { FolhaFiltros, type GrupoFiltro } from '../componentes/FolhaFiltros'
import { useCatalogo } from '../dados/ContextoCatalogo'

const TITULO_FACETA: Record<Faceta, string> = {
  genero: 'Género',
  familia: 'Família olfativa',
  concentracao: 'Concentração',
  marca: 'Marca',
  nota: 'Notas',
}

const colador = new Intl.Collator('pt', { sensitivity: 'base' })

export default function Explorar() {
  const c = useCatalogo()
  return (
    <Ecra titulo="Explorar">
      {'estado' in c && <p className="mt-4 text-texto-suave" aria-busy="true">A carregar o catálogo…</p>}
      {'catalogo' in c &&
        (c.catalogo.perfumes.length === 0 ? (
          <EstadoVazio
            titulo="Ainda não há perfumes no catálogo."
            texto="Cada perfume só entra depois de verificado, com a fonte de cada informação."
          />
        ) : (
          <ExplorarCatalogo catalogo={c.catalogo} />
        ))}
    </Ecra>
  )
}

function ExplorarCatalogo({ catalogo }: { catalogo: CatalogoPublicado }) {
  const [params, setParams] = useSearchParams()
  const [folhaAberta, setFolhaAberta] = useState(false)
  const botaoFiltros = useRef<HTMLButtonElement>(null)

  const vistas = useMemo(() => criarVistas(catalogo), [catalogo])
  const indice = useMemo(() => criarIndice(vistas), [vistas])
  const estado = lerEstado(params, catalogo)
  const { termo, filtros, ordem } = estado

  const atualizar = (novo: EstadoExplorar) => setParams(escreverEstado(novo), { replace: true })
  const fecharFolha = useCallback(() => setFolhaAberta(false), [])

  const encontrados = useMemo(() => pesquisar(indice, termo), [indice, termo])
  const resultados = ordenar(filtrar(encontrados, filtros), ordem)

  // Opções de cada faceta: só as que algum perfume publicado usa.
  const grupos: GrupoFiltro[] = useMemo(() => {
    const usados = (f: Faceta) => new Set(vistas.flatMap((v) => valoresDe(v, f)))
    const porRotulo = (a: { rotulo: string }, b: { rotulo: string }) => colador.compare(a.rotulo, b.rotulo)
    const generos = usados('genero')
    const concentracoes = usados('concentracao')
    const familias = usados('familia')
    const marcas = usados('marca')
    const notas = usados('nota')
    return [
      {
        faceta: 'genero',
        titulo: TITULO_FACETA.genero,
        opcoes: Object.entries(ROTULO_GENERO)
          .filter(([v]) => generos.has(v))
          .map(([valor, rotulo]) => ({ valor, rotulo })),
      },
      {
        faceta: 'familia',
        titulo: TITULO_FACETA.familia,
        opcoes: catalogo.familias.filter((f) => familias.has(f.id)).map((f) => ({ valor: f.id, rotulo: f.nome })),
      },
      {
        faceta: 'concentracao',
        titulo: TITULO_FACETA.concentracao,
        opcoes: Object.entries(ROTULO_CONCENTRACAO)
          .filter(([v]) => concentracoes.has(v))
          .map(([valor, rotulo]) => ({ valor, rotulo })),
      },
      {
        faceta: 'marca',
        titulo: TITULO_FACETA.marca,
        opcoes: catalogo.marcas
          .filter((m) => marcas.has(m.id))
          .map((m) => ({ valor: m.id, rotulo: m.nome }))
          .sort(porRotulo),
      },
      {
        faceta: 'nota',
        titulo: TITULO_FACETA.nota,
        opcoes: catalogo.notas
          .filter((n) => notas.has(n.id))
          .map((n) => ({ valor: n.id, rotulo: n.nome }))
          .sort(porRotulo),
      },
    ]
  }, [catalogo, vistas])

  const rotuloDe = (faceta: Faceta, valor: string) =>
    grupos.find((g) => g.faceta === faceta)?.opcoes.find((o) => o.valor === valor)?.rotulo ?? valor

  const contagens = Object.fromEntries(
    FACETAS.map((f) => [f, contarOpcoes(encontrados, filtros, f)]),
  ) as Record<Faceta, Map<string, number>>

  const mudarFiltro = (faceta: Faceta, valor: string, marcado: boolean) => {
    const atuais = filtros[faceta]
    const novos = marcado ? [...atuais, valor] : atuais.filter((v) => v !== valor)
    atualizar({ ...estado, filtros: { ...filtros, [faceta]: novos } })
  }

  const ativos = FACETAS.flatMap((f) => filtros[f].map((valor) => ({ faceta: f, valor, rotulo: rotuloDe(f, valor) })))
  const total = resultados.length

  return (
    <div className="mt-6">
      <input
        type="search"
        aria-label="Pesquisar"
        placeholder="Nome, marca ou nota"
        value={termo}
        onChange={(e) => {
          const novo = e.target.value
          // Se a ordem era a predefinida, passa à predefinida do novo termo (relevância só com pesquisa).
          const seguir = ordem === ordemPorOmissao(termo)
          atualizar({ ...estado, termo: novo, ordem: seguir ? ordemPorOmissao(novo) : ordem })
        }}
        autoComplete="off"
        enterKeyHint="search"
        className="w-full rounded-full border border-linha bg-superficie px-5 py-3 text-[16px] outline-none placeholder:text-texto-suave focus:border-dourado"
      />

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          ref={botaoFiltros}
          type="button"
          onClick={() => setFolhaAberta(true)}
          className="rounded-full border border-linha px-4 py-2 text-sm hover:border-dourado"
        >
          {ativos.length > 0 ? `Filtros · ${ativos.length}` : 'Filtros'}
        </button>
        <label className="flex items-center gap-2 text-sm text-texto-suave">
          <span aria-hidden="true">Ordenar:</span>
          <select
            aria-label="Ordenar"
            value={ordem}
            onChange={(e) => atualizar({ ...estado, ordem: e.target.value as Ordem })}
            className="rounded-full border border-linha bg-superficie px-3 py-2 text-texto"
          >
            {termo.trim() && <option value="relevancia">Relevância</option>}
            <option value="nome">Nome</option>
            <option value="marca">Marca</option>
          </select>
        </label>
      </div>

      {ativos.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Filtros ativos">
          {ativos.map((a) => (
            <li key={`${a.faceta}:${a.valor}`}>
              <button
                type="button"
                aria-label={`Retirar ${a.rotulo}`}
                onClick={() => mudarFiltro(a.faceta, a.valor, false)}
                className="flex items-center gap-1.5 rounded-full bg-areia px-3 py-1 text-sm hover:bg-bege/50"
              >
                {a.rotulo} <span aria-hidden="true">✕</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-5 text-sm text-texto-suave" aria-live="polite">
        {total} {total === 1 ? 'perfume' : 'perfumes'}
      </p>

      {total === 0 ? (
        <div className="mt-6 rounded-2xl border border-linha bg-superficie px-6 py-12 text-center">
          <p className="font-titulo text-2xl">Nenhum perfume corresponde à pesquisa.</p>
          <button
            type="button"
            onClick={() => atualizar({ termo: '', filtros: FILTROS_VAZIOS, ordem: 'nome' })}
            className="mt-4 rounded-full border border-linha px-4 py-2 text-sm hover:border-dourado"
          >
            Limpar pesquisa e filtros
          </button>
        </div>
      ) : (
        <ul aria-label="Perfumes" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {resultados.map((v) => (
            <li key={v.perfume.id}>
              <CartaoPerfume vista={v} />
            </li>
          ))}
        </ul>
      )}

      {folhaAberta && (
        <FolhaFiltros
          grupos={grupos}
          filtros={filtros}
          contagens={contagens}
          resultados={total}
          aoMudar={mudarFiltro}
          aoLimpar={() => atualizar({ ...estado, filtros: FILTROS_VAZIOS })}
          aoFechar={fecharFolha}
          regresso={botaoFiltros}
        />
      )}
    </div>
  )
}
