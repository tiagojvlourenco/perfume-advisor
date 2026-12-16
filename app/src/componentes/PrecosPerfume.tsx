import { useId, useState } from 'react'
import { ROTULO_CONCENTRACAO, ROTULO_FORMATO } from '@core/catalogo/rotulos'
import type { CatalogoPublicado, Episodio, Perfume } from '@core/dados/esquemas'
import { formatarData, formatarDataHora, formatarPreco, formatarPrecoMl } from '@core/formatacao'
import { historicoDaVariante, precosDoPerfume, type LinhaPreco, type PrecosVariante } from '@core/precos/vista'
import { ENDERECO_RECOLHA, lerChave, mensagemDaAtualizacao, pedirAtualizacao, type ServicoRecolha } from '../dados/servicoRecolha'

interface Props {
  catalogo: CatalogoPublicado
  perfume: Perfume
  agora: Date
  servico?: ServicoRecolha
}

/** Preços de cada tamanho do perfume, loja a loja, com o estado e a data de cada um. */
export function PrecosPerfume({ catalogo, perfume, agora, servico = { endereco: ENDERECO_RECOLHA } }: Props) {
  const variantes = precosDoPerfume(catalogo, perfume.id, agora).sort(
    (a, b) => a.variante.volumeMl - b.variante.volumeMl || a.variante.formato.localeCompare(b.variante.formato),
  )
  if (variantes.every((v) => v.linhas.length === 0)) return <p>Ainda não há preços para este perfume.</p>

  const lojaDaOferta = new Map(
    catalogo.ofertas.map((o) => [o.id, catalogo.lojas.find((l) => l.id === o.lojaId)?.nome ?? o.lojaId]),
  )
  const automaticas = variantes.some((v) => v.linhas.some((l) => l.oferta.origem === 'automatica'))
  return (
    <div className="space-y-8">
      {variantes.map((v) => (
        <Tamanho
          key={v.variante.id}
          precos={v}
          titulo={tituloDoTamanho(perfume, v)}
          historico={historicoDaVariante(catalogo, v.variante.id, agora)}
          lojaDaOferta={lojaDaOferta}
        />
      ))}
      {automaticas && <AtualizarPerfume perfumeId={perfume.id} servico={servico} />}
    </div>
  )
}

/** Só aparece com a chave guardada neste aparelho e o serviço de recolha configurado. */
function AtualizarPerfume({ perfumeId, servico }: { perfumeId: string; servico: ServicoRecolha }) {
  const [mensagem, setMensagem] = useState<string>()
  const [aPedir, setAPedir] = useState(false)
  if (!servico.endereco || !lerChave()) return null

  async function atualizar() {
    setAPedir(true)
    const r = await pedirAtualizacao(perfumeId, servico.buscar, servico.endereco)
    setAPedir(false)
    setMensagem(mensagemDaAtualizacao(r, true))
  }
  return (
    <div>
      <button
        type="button"
        onClick={atualizar}
        disabled={aPedir}
        className="rounded-full border border-dourado px-4 py-2 text-sm text-dourado transition-colors duration-200 disabled:opacity-50"
      >
        Atualizar preços deste perfume
      </button>
      <p role="status" className="mt-2 text-sm">
        {mensagem}
      </p>
    </div>
  )
}

function tituloDoTamanho(perfume: Perfume, { variante }: PrecosVariante): string {
  const formato = ROTULO_FORMATO[variante.formato]
  return `${ROTULO_CONCENTRACAO[perfume.concentracao]} · ${variante.volumeMl} ml${formato ? ` (${formato})` : ''}`
}

function Tamanho({
  precos,
  titulo,
  historico,
  lojaDaOferta,
}: {
  precos: PrecosVariante
  titulo: string
  historico: ReturnType<typeof historicoDaVariante>
  lojaDaOferta: Map<string, string>
}) {
  const id = useId()
  const { linhas, melhor } = precos
  return (
    <div role="group" aria-labelledby={id}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={id} className="font-medium">
          {titulo}
        </h3>
        {melhor && melhor.precoCentimos !== undefined && (
          <p className="text-sm">
            Melhor preço <span className="font-semibold text-dourado">{formatarPreco(melhor.precoCentimos)}</span>
            {melhor.precoPorMlCentimos !== undefined && ` · ${formatarPrecoMl(melhor.precoPorMlCentimos)}`}
          </p>
        )}
      </div>

      {linhas.length === 0 ? (
        <p className="mt-2 text-texto-suave">Ainda não há preços para este tamanho.</p>
      ) : (
        <ul aria-label="Lojas" className="mt-2 divide-y divide-linha">
          {linhas.map((l) => (
            <Linha key={l.oferta.id} linha={l} />
          ))}
        </ul>
      )}

      {historico.mudancas.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-texto-suave transition-colors duration-200 hover:text-texto">
            Histórico
          </summary>
          <ul aria-label="Mudanças de preço" className="mt-2 space-y-1">
            {[...historico.mudancas].reverse().map((e) => (
              <li key={`${e.ofertaId}|${e.desde}`}>{textoDaMudanca(e, lojaDaOferta)}</li>
            ))}
          </ul>
          {historico.minimo90Dias && (
            <p className="mt-2 text-texto-suave">
              {`Mínimo dos últimos 90 dias: ${formatarPreco(historico.minimo90Dias.precoCentimos)} (${lojaDaOferta.get(historico.minimo90Dias.ofertaId)}, ${formatarData(historico.minimo90Dias.desde)})`}
            </p>
          )}
        </details>
      )}
    </div>
  )
}

function textoDaMudanca(e: Episodio, lojaDaOferta: Map<string, string>): string {
  const partes = [formatarData(e.desde), lojaDaOferta.get(e.ofertaId) ?? e.ofertaId]
  if (e.precoCentimos !== undefined) partes.push(formatarPreco(e.precoCentimos))
  if (e.disponibilidade === 'esgotado') partes.push('Esgotado')
  return partes.join(' · ')
}

function textoDoEstado({ estado, data }: LinhaPreco): string {
  switch (estado) {
    case 'atualizado':
      return `Atualizado · ${formatarDataHora(data!)}`
    case 'desatualizado':
      return `Desatualizado · verificado a ${formatarData(data!)}`
    case 'indisponivel':
      return `Esgotado · ${formatarDataHora(data!)}`
    case 'erro':
      return data ? `Erro na consulta · último preço a ${formatarData(data)}` : 'Erro na consulta'
    case 'nao_verificada':
      return 'Fonte não verificada'
    case 'manual':
      return `Inserido manualmente a ${formatarData(data!)}`
    case 'sem_dados':
      return 'Ainda não verificado'
  }
}

function Linha({ linha }: { linha: LinhaPreco }) {
  const esbatida = linha.estado === 'desatualizado' || linha.estado === 'erro'
  const { loja, oferta, precoCentimos, precoPorMlCentimos, motivo } = linha
  return (
    <li
      className={`grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 py-3 sm:grid-cols-[9rem_1fr_auto_auto] sm:items-baseline ${esbatida ? 'text-texto-suave' : ''}`}
    >
      <span className="font-medium">{loja.nome}</span>
      <span className="text-right tabular-nums sm:order-3">
        {precoCentimos !== undefined ? formatarPreco(precoCentimos) : <span aria-hidden="true">—</span>}
        {precoPorMlCentimos !== undefined && (
          <span className="block text-xs text-texto-suave">{formatarPrecoMl(precoPorMlCentimos)}</span>
        )}
      </span>
      <div className="text-sm sm:order-2">
        <p className={esbatida ? '' : 'text-texto-suave'}>{textoDoEstado(linha)}</p>
        {motivo && (linha.estado === 'erro' || linha.estado === 'nao_verificada') && <p className="text-xs text-texto-suave">{motivo}</p>}
      </div>
      <a
        href={oferta.url}
        target="_blank"
        rel="noopener noreferrer"
        className="self-center justify-self-end border-b border-dourado text-sm text-dourado sm:order-4"
      >
        Ver na loja<span className="sr-only">{` ${loja.nome} (abre noutro separador)`}</span>
      </a>
    </li>
  )
}
