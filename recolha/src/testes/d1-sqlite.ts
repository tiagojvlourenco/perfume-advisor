// Só para testes: uma D1 mínima sobre o SQLite do Node, com o comportamento da D1 que o serviço usa
// (prepare/bind/first/all/run, batch numa transação, exec). Como a D1, recusa parâmetros `undefined`.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

type Valor = string | number | null | boolean

function converter(valores: Valor[]): SQLInputValue[] {
  return valores.map((v, i) => {
    if (v === undefined) throw new Error(`D1_TYPE_ERROR: o parâmetro ${i + 1} é undefined`)
    return typeof v === 'boolean' ? Number(v) : v
  })
}

class Instrucao {
  constructor(
    private readonly bd: DatabaseSync,
    readonly sql: string,
    private readonly valores: Valor[] = [],
  ) {}

  bind(...valores: Valor[]): Instrucao {
    return new Instrucao(this.bd, this.sql, valores)
  }

  async first<T>(coluna?: string): Promise<T | null> {
    const linha = this.bd.prepare(this.sql).get(...converter(this.valores)) as Record<string, unknown> | undefined
    if (!linha) return null
    return (coluna ? linha[coluna] : linha) as T
  }

  async all<T>(): Promise<{ results: T[]; success: true; meta: object }> {
    return { results: this.todas() as T[], success: true, meta: {} }
  }

  async run(): Promise<{ results: []; success: true; meta: { changes: number } }> {
    const r = this.bd.prepare(this.sql).run(...converter(this.valores))
    return { results: [], success: true, meta: { changes: Number(r.changes) } }
  }

  todas(): unknown[] {
    const s = this.bd.prepare(this.sql)
    return s.columns().length > 0 ? s.all(...converter(this.valores)) : (s.run(...converter(this.valores)), [])
  }
}

export interface D1Teste {
  prepare(sql: string): Instrucao
  batch(instrucoes: Instrucao[]): Promise<Array<{ results: unknown[]; success: true; meta: object }>>
  exec(sql: string): Promise<{ count: number; duration: number }>
  /** Número de consultas feitas (para confirmar o limite de 50 por execução no plano gratuito). */
  consultas: number
}

export function criarD1Teste(): D1Database {
  const bd = new DatabaseSync(':memory:')
  const d1: D1Teste = {
    consultas: 0,
    prepare(sql) {
      const i = new Instrucao(bd, sql)
      // Conta cada execução de uma instrução como uma consulta, como a D1.
      const contar = <F extends (...a: never[]) => unknown>(f: F) =>
        ((...a: Parameters<F>) => {
          d1.consultas++
          return f(...a)
        }) as F
      const embrulhar = (x: Instrucao): Instrucao => {
        const bind = x.bind.bind(x)
        x.bind = (...v) => embrulhar(bind(...v))
        x.first = contar(x.first.bind(x))
        x.all = contar(x.all.bind(x))
        x.run = contar(x.run.bind(x))
        return x
      }
      return embrulhar(i)
    },
    async batch(instrucoes) {
      d1.consultas += instrucoes.length
      bd.exec('BEGIN')
      try {
        const r = instrucoes.map((i) => ({ results: i.todas(), success: true as const, meta: {} }))
        bd.exec('COMMIT')
        return r
      } catch (e) {
        bd.exec('ROLLBACK')
        throw e
      }
    },
    async exec(sql) {
      d1.consultas++
      bd.exec(sql)
      return { count: 1, duration: 0 }
    },
  }
  return d1 as unknown as D1Database
}

/** Consultas feitas até agora numa D1 de teste. */
export const consultasFeitas = (bd: D1Database): number => (bd as unknown as D1Teste).consultas
