// Armazém sobre a D1. No plano gratuito cada execução só pode fazer 50 consultas (que contam como
// pedidos à rede) e cada consulta aceita 100 parâmetros: por isso as listas inteiras gravam-se numa
// só instrução, com json_each, e as leituras trazem tudo o que é preciso de uma vez.
import type { Episodio, ResultadoDescoberta } from '../../core/dados/esquemas'
import { ofertaDevida } from '../../core/precos/horario'
import type { EstadoInterno } from '../../core/precos/tentativa'
import { lojaDisponivel, type ArmazemRecolha, type ContagemLoja, type Controlo, type LojaRecolha, type OfertaRecolha } from './armazem'

const TABELAS = [
  'CREATE TABLE IF NOT EXISTS controlo (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS lojas (loja_id TEXT PRIMARY KEY, dados TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS ofertas (oferta_id TEXT PRIMARY KEY, loja_id TEXT NOT NULL, perfume_id TEXT NOT NULL, url TEXT NOT NULL, alvo TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS estados (oferta_id TEXT PRIMARY KEY, dados TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS episodios (oferta_id TEXT NOT NULL, desde TEXT NOT NULL, dados TEXT NOT NULL, PRIMARY KEY (oferta_id, desde))',
  'CREATE TABLE IF NOT EXISTS robots (loja_id TEXT PRIMARY KEY, texto TEXT NOT NULL, lido_em TEXT NOT NULL, disponivel INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS candidatos (url TEXT NOT NULL, perfume_id TEXT NOT NULL, loja_id TEXT NOT NULL, resultado TEXT, PRIMARY KEY (url, perfume_id))',
  'CREATE TABLE IF NOT EXISTS sonda (n INTEGER PRIMARY KEY AUTOINCREMENT, linha TEXT NOT NULL)',
]

const mais = (a?: string, b?: string) => (!a ? b : !b ? a : Date.parse(a) >= Date.parse(b) ? a : b)

export function criarArmazemD1(bd: D1Database): ArmazemRecolha {
  async function lerControlo(): Promise<Controlo> {
    const { results } = await bd.prepare('SELECT chave, valor FROM controlo').all<{ chave: string; valor: string }>()
    return Object.fromEntries(results.map((r) => [r.chave, JSON.parse(r.valor)])) as Controlo
  }

  async function guardarControlo(c: Partial<Controlo>): Promise<void> {
    const instrucoes = Object.entries(c).map(([chave, valor]) =>
      valor === undefined
        ? bd.prepare('DELETE FROM controlo WHERE chave = ?').bind(chave)
        : bd.prepare('INSERT OR REPLACE INTO controlo (chave, valor) VALUES (?, ?)').bind(chave, JSON.stringify(valor)),
    )
    if (instrucoes.length > 0) await bd.batch(instrucoes)
  }

  async function lojas(): Promise<LojaRecolha[]> {
    const { results } = await bd.prepare('SELECT dados FROM lojas ORDER BY loja_id').all<{ dados: string }>()
    return results.map((r) => JSON.parse(r.dados) as LojaRecolha)
  }

  return {
    async preparar() {
      await bd.batch(TABELAS.map((sql) => bd.prepare(sql)))
    },

    lerControlo,
    guardarControlo,

    async substituirConfiguracao(novasLojas, ofertas) {
      await bd.batch([
        bd.prepare('DELETE FROM lojas'),
        bd
          .prepare("INSERT INTO lojas (loja_id, dados) SELECT json_extract(value, '$.lojaId'), value FROM json_each(?)")
          .bind(JSON.stringify(novasLojas)),
        bd.prepare('DELETE FROM ofertas'),
        bd
          .prepare(
            `INSERT INTO ofertas (oferta_id, loja_id, perfume_id, url, alvo)
             SELECT json_extract(value, '$.ofertaId'), json_extract(value, '$.lojaId'), json_extract(value, '$.perfumeId'),
                    json_extract(value, '$.url'), json_extract(value, '$.alvo')
             FROM json_each(?)`,
          )
          .bind(JSON.stringify(ofertas)),
        bd.prepare('DELETE FROM estados WHERE oferta_id NOT IN (SELECT oferta_id FROM ofertas)'),
      ])
    },

    async ofertasDevidas(agora, limite) {
      const controlo = await lerControlo()
      const { results } = await bd
        .prepare(
          `SELECT o.oferta_id, o.loja_id, o.perfume_id, o.url, o.alvo, e.dados AS estado, l.dados AS loja
           FROM ofertas o JOIN lojas l ON l.loja_id = o.loja_id LEFT JOIN estados e ON e.oferta_id = o.oferta_id`,
        )
        .all<{ oferta_id: string; loja_id: string; perfume_id: string; url: string; alvo: string; estado: string | null; loja: string }>()
      const devidas = results
        .filter((r) => lojaDisponivel(JSON.parse(r.loja) as LojaRecolha, agora))
        .map((r) => {
          const o: OfertaRecolha & { estado?: EstadoInterno } = {
            ofertaId: r.oferta_id,
            lojaId: r.loja_id,
            perfumeId: r.perfume_id,
            url: r.url,
            alvo: JSON.parse(r.alvo),
          }
          if (r.estado) o.estado = JSON.parse(r.estado) as EstadoInterno
          return o
        })
        .filter((o) => ofertaDevida(o.estado, agora, mais(controlo.pedidoManualEm, controlo.pedidoManualPerfumeEm?.[o.perfumeId])))
        .sort(
          (a, b) =>
            (a.estado?.ultimaTentativaEm ?? '').localeCompare(b.estado?.ultimaTentativaEm ?? '') ||
            a.ofertaId.localeCompare(b.ofertaId),
        )
      // Uma página por loja; as ofertas com o mesmo URL leem-se no mesmo pedido.
      const paginas = new Map<string, string>()
      for (const o of devidas) {
        if (paginas.size >= limite) break
        if (!paginas.has(o.lojaId)) paginas.set(o.lojaId, o.url)
      }
      return devidas.filter((o) => paginas.get(o.lojaId) === o.url)
    },

    async guardarTentativa(ofertaId, estado, episodio) {
      const instrucoes = [
        bd.prepare('INSERT OR REPLACE INTO estados (oferta_id, dados) VALUES (?, ?)').bind(ofertaId, JSON.stringify(estado)),
      ]
      if (episodio) {
        instrucoes.push(
          bd
            .prepare('INSERT OR REPLACE INTO episodios (oferta_id, desde, dados) VALUES (?, ?, ?)')
            .bind(episodio.ofertaId, episodio.desde, JSON.stringify(episodio)),
        )
      }
      await bd.batch(instrucoes)
    },

    lojas,

    async estadoLoja(lojaId) {
      const r = await bd.prepare('SELECT dados FROM lojas WHERE loja_id = ?').bind(lojaId).first<{ dados: string }>()
      return r ? (JSON.parse(r.dados) as LojaRecolha) : undefined
    },

    async guardarLoja(l) {
      await bd.prepare('INSERT OR REPLACE INTO lojas (loja_id, dados) VALUES (?, ?)').bind(l.lojaId, JSON.stringify(l)).run()
    },

    async robots(lojaId) {
      const r = await bd
        .prepare('SELECT texto, lido_em, disponivel FROM robots WHERE loja_id = ?')
        .bind(lojaId)
        .first<{ texto: string; lido_em: string; disponivel: number }>()
      return r ? { texto: r.texto, lidoEm: r.lido_em, disponivel: r.disponivel === 1 } : undefined
    },

    async guardarRobots(lojaId, r) {
      await bd
        .prepare('INSERT OR REPLACE INTO robots (loja_id, texto, lido_em, disponivel) VALUES (?, ?, ?, ?)')
        .bind(lojaId, r.texto, r.lidoEm, r.disponivel ? 1 : 0)
        .run()
    },

    async paraPublicar(episodiosDesde = '') {
      const controlo = await lerControlo()
      const [estadosR, episodiosR, todasLojas] = await Promise.all([
        bd
          .prepare('SELECT e.dados, o.loja_id FROM estados e JOIN ofertas o ON o.oferta_id = e.oferta_id ORDER BY e.oferta_id')
          .all<{ dados: string; loja_id: string }>(),
        bd
          .prepare('SELECT dados FROM episodios WHERE desde >= ? ORDER BY oferta_id, desde')
          .bind(episodiosDesde)
          .all<{ dados: string }>(),
        lojas(),
      ])
      const estados = estadosR.results.map((r) => ({ lojaId: r.loja_id, e: JSON.parse(r.dados) as EstadoInterno }))
      const contagens: Record<string, ContagemLoja> = Object.fromEntries(
        todasLojas.map((l) => [l.lojaId, { ok: 0, erros: 0, bloqueios: 0 }]),
      )
      const desde = controlo.cicloIniciadoEm ? Date.parse(controlo.cicloIniciadoEm) : -Infinity
      const doCiclo = estados
        .filter(({ e }) => e.ultimaTentativaEm !== undefined && Date.parse(e.ultimaTentativaEm) >= desde)
        .sort((a, b) => (a.e.ultimaTentativaEm ?? '').localeCompare(b.e.ultimaTentativaEm ?? ''))
      for (const { lojaId, e } of doCiclo) {
        const c = (contagens[lojaId] ??= { ok: 0, erros: 0, bloqueios: 0 })
        if (e.ultimoEstado === 'ok') {
          c.ok++
          continue
        }
        if (e.ultimoEstado === 'bloqueado') c.bloqueios++
        else c.erros++
        const erro = e.ultimoErro ?? (e.codigoHttp ? `HTTP ${e.codigoHttp}` : undefined)
        if (erro) c.ultimoErro = erro
      }
      return {
        estados: estados.map(({ e }) => e),
        episodios: episodiosR.results.map((r) => JSON.parse(r.dados) as Episodio),
        lojas: todasLojas,
        contagens,
      }
    },

    async marcarPedidoManual(agora, perfumeId) {
      if (!perfumeId) return guardarControlo({ pedidoManualEm: agora.toISOString() })
      const { pedidoManualPerfumeEm } = await lerControlo()
      await guardarControlo({ pedidoManualPerfumeEm: { ...pedidoManualPerfumeEm, [perfumeId]: agora.toISOString() } })
    },

    async precosPorMl(alvoIds) {
      const { results } = await bd
        .prepare(
          `SELECT o.oferta_id, json_extract(o.alvo, '$.id') AS alvo_id, json_extract(o.alvo, '$.volumeMl') AS volume,
                  json_extract(e.dados, '$.precoCentimos') AS preco
           FROM ofertas o JOIN estados e ON e.oferta_id = o.oferta_id
           WHERE json_extract(o.alvo, '$.id') IN (SELECT value FROM json_each(?))
             AND json_extract(e.dados, '$.ultimaVerificacaoOkEm') IS NOT NULL
             AND json_extract(e.dados, '$.precoCentimos') IS NOT NULL
           ORDER BY o.oferta_id`,
        )
        .bind(JSON.stringify(alvoIds))
        .all<{ oferta_id: string; alvo_id: string; volume: number; preco: number }>()
      return results.map((r) => ({ ofertaId: r.oferta_id, alvoId: r.alvo_id, porMl: r.preco / r.volume }))
    },

    async contarOfertas(perfumeId) {
      const r = perfumeId
        ? await bd.prepare('SELECT COUNT(*) AS n FROM ofertas WHERE perfume_id = ?').bind(perfumeId).first<{ n: number }>()
        : await bd.prepare('SELECT COUNT(*) AS n FROM ofertas').first<{ n: number }>()
      return r?.n ?? 0
    },

    async substituirCandidatos(c) {
      const lista = JSON.stringify(c)
      await bd.batch([
        bd
          .prepare(
            `DELETE FROM candidatos WHERE url || char(10) || perfume_id NOT IN
             (SELECT json_extract(value, '$.url') || char(10) || json_extract(value, '$.perfumeId') FROM json_each(?))`,
          )
          .bind(lista),
        bd
          .prepare(
            `INSERT OR IGNORE INTO candidatos (url, perfume_id, loja_id)
             SELECT json_extract(value, '$.url'), json_extract(value, '$.perfumeId'), json_extract(value, '$.lojaId') FROM json_each(?)`,
          )
          .bind(lista),
      ])
    },

    async candidatoDevido(agora) {
      const { results } = await bd
        .prepare(
          `SELECT c.url, c.perfume_id, c.loja_id, l.dados AS loja FROM candidatos c JOIN lojas l ON l.loja_id = c.loja_id
           WHERE c.resultado IS NULL ORDER BY c.perfume_id, c.url`,
        )
        .all<{ url: string; perfume_id: string; loja_id: string; loja: string }>()
      const r = results.find((x) => lojaDisponivel(JSON.parse(x.loja) as LojaRecolha, agora))
      return r ? { perfumeId: r.perfume_id, lojaId: r.loja_id, url: r.url } : undefined
    },

    async guardarResultadoCandidato(r: ResultadoDescoberta) {
      await bd
        .prepare('UPDATE candidatos SET resultado = ? WHERE url = ? AND perfume_id = ?')
        .bind(JSON.stringify(r), r.url, r.perfumeId)
        .run()
    },

    async resultadosCandidatos() {
      const { results } = await bd
        .prepare('SELECT resultado FROM candidatos WHERE resultado IS NOT NULL ORDER BY perfume_id, url')
        .all<{ resultado: string }>()
      return results.map((r) => JSON.parse(r.resultado) as ResultadoDescoberta)
    },

    async guardarSonda(linha) {
      await bd.prepare('INSERT INTO sonda (linha) VALUES (?)').bind(JSON.stringify(linha)).run()
    },

    async lerSonda() {
      const { results } = await bd.prepare('SELECT linha FROM sonda ORDER BY n').all<{ linha: string }>()
      return results.map((r) => JSON.parse(r.linha) as object)
    },
  }
}

