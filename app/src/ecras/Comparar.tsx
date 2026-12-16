import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ROTULO_CONCENTRACAO, ROTULO_FORMATO } from '@core/catalogo/rotulos'
import type { CatalogoPublicado, Perfume, Variante } from '@core/dados/esquemas'
import { formatarPreco, formatarPrecoMl, formatarVariacao } from '@core/formatacao'
import { precosDoPerfume, type LinhaPreco } from '@core/precos/vista'
import { AvisoPrecosParados } from '../componentes/AvisoPrecosParados'
import { Ecra } from '../componentes/Ecra'
import { EstadoVazio } from '../componentes/EstadoVazio'
import { useCatalogo } from '../dados/ContextoCatalogo'

const ORDENS = { descida: 'Maiores descidas', preco_ml: 'Preço por ml', nome: 'Nome' } as const
type Ordem = keyof typeof ORDENS
const eOrdem = (v: string | null): v is Ordem => v !== null && Object.hasOwn(ORDENS, v)

interface MelhorPreco {
  perfume: Perfume
  marca: string
  variante: Variante
  tamanho: string
  melhor: LinhaPreco & { precoCentimos: number }
  /** Variação desde o preço anterior da mesma oferta, em %, quando existe. */
  variacao?: number
}

function melhoresPrecos(c: CatalogoPublicado, agora: Date): MelhorPreco[] {
  const marcas = new Map(c.marcas.map((m) => [m.id, m.nome]))
  const anteriores = new Map(c.precosAtuais.map((e) => [e.ofertaId, e.precoAnteriorCentimos]))
  return c.perfumes.flatMap((perfume) =>
    precosDoPerfume(c, perfume.id, agora).flatMap(({ variante, melhor }) => {
      if (!melhor || melhor.precoCentimos === undefined) return []
      const anterior = anteriores.get(melhor.oferta.id)
      const formato = ROTULO_FORMATO[variante.formato]
      return [
        {
          perfume,
          marca: marcas.get(perfume.marcaId) ?? '',
          variante,
          tamanho: `${ROTULO_CONCENTRACAO[perfume.concentracao]} · ${variante.volumeMl} ml${formato ? ` (${formato})` : ''}`,
          melhor: melhor as MelhorPreco['melhor'],
          variacao: anterior ? ((melhor.precoCentimos - anterior) / anterior) * 100 : undefined,
        },
      ]
    }),
  )
}

const porNome = (a: MelhorPreco, b: MelhorPreco) =>
  `${a.marca} ${a.perfume.nome}`.localeCompare(`${b.marca} ${b.perfume.nome}`, 'pt') ||
  ROTULO_CONCENTRACAO[a.perfume.concentracao].localeCompare(ROTULO_CONCENTRACAO[b.perfume.concentracao], 'pt') ||
  a.variante.volumeMl - b.variante.volumeMl ||
  a.tamanho.localeCompare(b.tamanho, 'pt')

const ORDENAR: Record<Ordem, (a: MelhorPreco, b: MelhorPreco) => number> = {
  // Descidas primeiro (a maior à frente), depois sem variação, depois subidas.
  descida: (a, b) => (a.variacao ?? 0) - (b.variacao ?? 0) || porNome(a, b),
  preco_ml: (a, b) => (a.melhor.precoPorMlCentimos ?? Infinity) - (b.melhor.precoPorMlCentimos ?? Infinity) || porNome(a, b),
  nome: porNome,
}

export default function Comparar() {
  const c = useCatalogo()
  const [params, setParams] = useSearchParams()
  const pedida = params.get('ordem')
  const ordem: Ordem = eOrdem(pedida) ? pedida : 'descida'
  const catalogo = 'catalogo' in c ? c.catalogo : undefined
  const agora = useMemo(() => new Date(), [catalogo])
  const linhas = useMemo(() => (catalogo ? melhoresPrecos(catalogo, agora) : []), [catalogo, agora])

  if ('estado' in c) {
    return (
      <Ecra titulo="Comparar">
        <p className="mt-4 text-texto-suave" aria-busy="true">A carregar o catálogo…</p>
      </Ecra>
    )
  }
  return (
    <Ecra titulo="Comparar">
      {catalogo && <AvisoPrecosParados catalogo={catalogo} agora={agora} />}
      {linhas.length === 0 ? (
        <EstadoVazio
          titulo="A comparação de preços chega com as primeiras lojas."
          texto="Só se comparam produtos iguais: a mesma fragrância, concentração e volume."
        />
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-prose text-sm text-texto-suave">
              O melhor preço de cada tamanho, só entre ofertas confirmadas, atualizadas e disponíveis.
            </p>
            <label className="flex items-center gap-2 text-sm text-texto-suave">
              <span aria-hidden="true">Ordenar:</span>
              <select
                aria-label="Ordenar"
                value={ordem}
                onChange={(e) => setParams(e.target.value === 'descida' ? {} : { ordem: e.target.value }, { replace: true })}
                className="rounded-full border border-linha bg-superficie px-3 py-2 text-texto"
              >
                {Object.entries(ORDENS).map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <ul aria-label="Melhores preços" className="mt-4 divide-y divide-linha border-y border-linha">
            {[...linhas].sort(ORDENAR[ordem]).map((l) => (
              <li key={l.variante.id}>
                <LinhaComparar linha={l} />
              </li>
            ))}
          </ul>
        </>
      )}
    </Ecra>
  )
}

function LinhaComparar({ linha }: { linha: MelhorPreco }) {
  const { perfume, marca, tamanho, melhor, variacao } = linha
  const textoVariacao = variacao !== undefined ? formatarVariacao(variacao) : undefined
  return (
    <Link
      to={`/perfume/${perfume.id}`}
      className="grid grid-cols-[1fr_auto] gap-x-4 py-4 transition-colors duration-200 hover:text-dourado"
    >
      <span className="min-w-0">
        <span className="block text-xs font-medium tracking-[0.18em] text-texto-suave uppercase">{marca}</span>
        <span className="block font-medium [overflow-wrap:anywhere]">{perfume.nome}</span>
        <span className="block text-sm text-texto-suave">
          {[tamanho, melhor.loja.nome, melhor.precoPorMlCentimos !== undefined && formatarPrecoMl(melhor.precoPorMlCentimos)]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
      <span className="text-right">
        <span className="block font-semibold tabular-nums">{formatarPreco(melhor.precoCentimos)}</span>
        {textoVariacao && <span className="block text-sm text-texto-suave tabular-nums">{textoVariacao}</span>}
      </span>
    </Link>
  )
}
