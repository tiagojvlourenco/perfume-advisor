import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ROTULO_CONCENTRACAO, ROTULO_FORMATO } from '@core/catalogo/rotulos'
import type { CatalogoPublicado, EstadoRecolha, Loja } from '@core/dados/esquemas'
import { formatarDataHora } from '@core/formatacao'
import { precosDoPerfume } from '@core/precos/vista'
import { Ecra } from '../componentes/Ecra'
import { useCatalogo } from '../dados/ContextoCatalogo'
import {
  ENDERECO_RECOLHA,
  esquecerChave,
  guardarChave,
  lerChave,
  mensagemDaAtualizacao,
  pedirAtualizacao,
  type ServicoRecolha,
} from '../dados/servicoRecolha'

type EstadoLojaRecolha = EstadoRecolha['lojas'][number]

interface Problema {
  chave: string
  perfumeId: string
  texto: string
}

/** Estado de cada loja: o da última publicação do serviço ou, sem ele, o que diz lojas.json. */
function textoDoEstado(loja: Loja, r: EstadoLojaRecolha | undefined, agora: Date): string {
  if (!loja.ativa) return 'Inativa'
  if (r?.estado === 'manual' || (!r && loja.conector === 'manual')) return 'Só preços manuais'
  if (!r) return 'Ainda sem recolha'
  if (r.estado === 'revisao') return 'Precisa de revisão'
  if (r.estado === 'pausada' && r.pausadaAte && Date.parse(r.pausadaAte) > agora.getTime()) {
    return `Em pausa até ${formatarDataHora(r.pausadaAte)}`
  }
  return 'Ativa'
}

function contagens({ ok, erros, bloqueios }: EstadoLojaRecolha): string {
  return `${ok} com êxito · ${erros} com erro · ${bloqueios} ${bloqueios === 1 ? 'bloqueio' : 'bloqueios'}`
}

/** Ofertas com erro na última consulta e páginas por confirmar, a partir dos estados calculados agora. */
function problemas(c: CatalogoPublicado, agora: Date): { erros: Problema[]; porConfirmar: Problema[] } {
  const marcas = new Map(c.marcas.map((m) => [m.id, m.nome]))
  const erros: Problema[] = []
  const porConfirmar: Problema[] = []
  for (const p of c.perfumes) {
    for (const { variante, linhas } of precosDoPerfume(c, p.id, agora)) {
      const formato = ROTULO_FORMATO[variante.formato]
      const tamanho = `${ROTULO_CONCENTRACAO[p.concentracao]} · ${variante.volumeMl} ml${formato ? ` (${formato})` : ''}`
      for (const l of linhas) {
        const item = { chave: l.oferta.id, perfumeId: p.id, texto: `${marcas.get(p.marcaId) ?? ''} ${p.nome} · ${tamanho} · ${l.loja.nome}: ${l.motivo ?? ''}` }
        if (l.estado === 'erro') erros.push(item)
        if (l.estado === 'nao_verificada') porConfirmar.push(item)
      }
    }
  }
  return { erros, porConfirmar }
}

export default function Gestao({ servico = { endereco: ENDERECO_RECOLHA } }: { servico?: ServicoRecolha }) {
  const c = useCatalogo()
  const catalogo = 'catalogo' in c ? c.catalogo : undefined
  const agora = useMemo(() => new Date(), [catalogo])
  const lista = useMemo(() => (catalogo ? problemas(catalogo, agora) : undefined), [catalogo, agora])

  if ('estado' in c) {
    return (
      <Ecra titulo="Gestão">
        <p className="mt-4 text-texto-suave" aria-busy="true">A carregar o catálogo…</p>
      </Ecra>
    )
  }
  return (
    <Ecra titulo="Gestão">
      <p className="mt-4 max-w-prose text-texto-suave">Recolha automática de preços: o que foi publicado, o estado de cada loja e o que precisa de atenção.</p>
      {catalogo && lista && (
        <>
          <Recolha catalogo={catalogo} agora={agora} />
          <ListaProblemas id="gestao-erros" titulo="Ofertas com erro" itens={lista.erros} />
          <ListaProblemas id="gestao-por-confirmar" titulo="Páginas por confirmar" itens={lista.porConfirmar} />
        </>
      )}
      <AtualizacaoManual servico={servico} />
    </Ecra>
  )
}

function Seccao({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className="text-sm tracking-wide text-texto-suave uppercase">
        {titulo}
      </h2>
      {children}
    </section>
  )
}

function Recolha({ catalogo, agora }: { catalogo: CatalogoPublicado; agora: Date }) {
  const { recolha } = catalogo
  const porLoja = new Map(recolha.lojas.map((l) => [l.lojaId, l]))
  const lojas = [...catalogo.lojas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
  const ciclo = recolha.cicloIniciadoEm
    ? `${formatarDataHora(recolha.cicloIniciadoEm)} – ${recolha.cicloTerminadoEm ? formatarDataHora(recolha.cicloTerminadoEm) : 'por acabar'}`
    : 'ainda não houve'
  return (
    <Seccao id="gestao-recolha" titulo="Recolha">
      <p className="mt-3">Última publicação: {recolha.publicadoEm ? formatarDataHora(recolha.publicadoEm) : 'ainda não houve'}</p>
      <p className="mt-1">Último ciclo: {ciclo}</p>
      {lojas.length === 0 ? (
        <p className="mt-4 text-texto-suave">Ainda não há lojas.</p>
      ) : (
        <ul aria-label="Lojas" className="mt-4 divide-y divide-linha border-y border-linha">
          {lojas.map((loja) => {
            const r = porLoja.get(loja.id)
            const mostrarContagens = r && r.estado !== 'manual'
            return (
              <li key={loja.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 py-3">
                <span className="font-medium">{loja.nome}</span>
                <span className="text-right text-sm">{textoDoEstado(loja, r, agora)}</span>
                {mostrarContagens && <span className="col-span-2 text-sm text-texto-suave">{contagens(r)}</span>}
                {r?.ultimoErro && <span className="col-span-2 text-xs text-texto-suave [overflow-wrap:anywhere]">Último erro: {r.ultimoErro}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </Seccao>
  )
}

function ListaProblemas({ id, titulo, itens }: { id: string; titulo: string; itens: Problema[] }) {
  return (
    <Seccao id={id} titulo={titulo}>
      {itens.length === 0 ? (
        <p className="mt-3 text-texto-suave">Nenhuma.</p>
      ) : (
        <ul aria-label={titulo} className="mt-3 space-y-2 text-sm">
          {itens.map((p) => (
            <li key={p.chave}>
              <Link to={`/perfume/${p.perfumeId}`} className="[overflow-wrap:anywhere] transition-colors duration-200 hover:text-dourado">
                {p.texto}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Seccao>
  )
}

function AtualizacaoManual({ servico }: { servico: ServicoRecolha }) {
  const [chave, setChave] = useState(lerChave)
  const [escrita, setEscrita] = useState('')
  const [mensagem, setMensagem] = useState<string>()
  const [aPedir, setAPedir] = useState(false)

  function guardar(e: FormEvent) {
    e.preventDefault()
    guardarChave(escrita)
    setChave(lerChave())
    setEscrita('')
    setMensagem(undefined)
  }

  function esquecer() {
    esquecerChave()
    setChave(undefined)
    setMensagem(undefined)
  }

  async function atualizar() {
    setAPedir(true)
    const r = await pedirAtualizacao(undefined, servico.buscar, servico.endereco)
    setAPedir(false)
    setMensagem(mensagemDaAtualizacao(r, false))
  }

  const botao = 'rounded-full border border-linha px-4 py-2 text-sm transition-colors duration-200 hover:border-texto disabled:cursor-not-allowed disabled:opacity-50'
  return (
    <Seccao id="gestao-atualizacao" titulo="Atualização manual">
      <p className="mt-3 max-w-prose text-sm text-texto-suave">
        A chave fica guardada só neste aparelho e serve apenas para pedir atualizações. {chave ? 'Há uma chave guardada.' : 'Ainda não há chave guardada.'}
      </p>
      <form onSubmit={guardar} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-col gap-1 text-sm">
          Chave de atualização
          <input
            type="password"
            autoComplete="off"
            value={escrita}
            onChange={(e) => setEscrita(e.target.value)}
            className="rounded-full border border-linha bg-superficie px-4 py-2 text-texto"
          />
        </label>
        <button type="submit" disabled={!escrita.trim()} className={botao}>
          Guardar
        </button>
        <button type="button" onClick={esquecer} disabled={!chave} className={botao}>
          Esquecer chave
        </button>
      </form>
      <button type="button" onClick={atualizar} disabled={!chave || aPedir} className={`mt-4 ${botao} border-dourado text-dourado`}>
        Atualizar agora
      </button>
      <p role="status" className="mt-3 text-sm">
        {mensagem}
      </p>
    </Seccao>
  )
}
