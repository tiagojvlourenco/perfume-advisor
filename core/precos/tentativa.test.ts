import { describe, expect, it } from 'vitest'
import { registarTentativa, type Avaliacao, type EstadoInterno } from './tentativa'

const OF = 'primor-ck-one-100'
const t0 = new Date('2026-12-15T03:10:00.000Z')
const minutos = (m: number) => new Date(t0.getTime() + m * 60_000)
const ok = (precoCentimos: number | undefined, disponibilidade: 'disponivel' | 'esgotado' = 'disponivel'): Avaliacao => ({
  tipo: 'ok',
  precoCentimos,
  disponibilidade,
  eanLido: '0088300607402',
})
const ctx = (agora: Date, precosPorMlOutrasLojas: number[] = []) => ({ agora, volumeMl: 100, precosPorMlOutrasLojas })
const valido = (preco: number): EstadoInterno => ({
  ofertaId: OF,
  precoCentimos: preco,
  disponibilidade: 'disponivel',
  ultimaTentativaEm: '2026-12-14T03:10:00.000Z',
  ultimaVerificacaoOkEm: '2026-12-14T03:10:00.000Z',
  ultimoEstado: 'ok',
  falhasTemporarias: 0,
})

describe('registarTentativa', () => {
  it('primeira observação cria episódio; preço igual não cria', () => {
    const r1 = registarTentativa(undefined, OF, ok(2019), ctx(t0))
    expect(r1.estado).toMatchObject({
      ofertaId: OF,
      precoCentimos: 2019,
      disponibilidade: 'disponivel',
      ultimaTentativaEm: t0.toISOString(),
      ultimaVerificacaoOkEm: t0.toISOString(),
      ultimoEstado: 'ok',
      eanLido: '0088300607402',
      falhasTemporarias: 0,
    })
    expect(r1.episodio).toEqual({ ofertaId: OF, desde: t0.toISOString(), precoCentimos: 2019, disponibilidade: 'disponivel' })
    const dia2 = new Date('2026-12-16T03:10:00.000Z')
    const r2 = registarTentativa(r1.estado, OF, ok(2019), ctx(dia2))
    expect(r2.episodio).toBeUndefined()
    expect(r2.estado.ultimaVerificacaoOkEm).toBe(dia2.toISOString())
    expect(r2.estado.precoAnteriorCentimos).toBeUndefined()
  })

  it('mudança de preço guarda o anterior e cria episódio; o anterior mantém-se até à mudança seguinte', () => {
    const r = registarTentativa(valido(2019), OF, ok(1899), ctx(t0))
    expect(r.estado).toMatchObject({ precoCentimos: 1899, precoAnteriorCentimos: 2019 })
    expect(r.episodio?.precoCentimos).toBe(1899)
    const r2 = registarTentativa(r.estado, OF, ok(1899), ctx(new Date('2026-12-16T03:10:00.000Z')))
    expect(r2.estado.precoAnteriorCentimos).toBe(2019)
  })

  it('falha mantém o último preço válido e a data da última verificação boa', () => {
    const falha: Avaliacao = { tipo: 'falha', estado: 'erro_http', mensagem: 'HTTP 404', codigoHttp: 404, temporaria: false }
    const r = registarTentativa(valido(2019), OF, falha, ctx(t0))
    expect(r.episodio).toBeUndefined()
    expect(r.estado).toMatchObject({
      precoCentimos: 2019,
      ultimaVerificacaoOkEm: '2026-12-14T03:10:00.000Z',
      ultimaTentativaEm: t0.toISOString(),
      ultimoEstado: 'erro_http',
      ultimoErro: 'HTTP 404',
      codigoHttp: 404,
    })
    expect(r.estado.proximaTentativaEm).toBeUndefined()
  })

  it('preço 60 % abaixo fica em quarentena; o mesmo preço no ciclo seguinte é aceite', () => {
    const r1 = registarTentativa(valido(10000), OF, ok(4000), ctx(t0))
    expect(r1.episodio).toBeUndefined()
    expect(r1.estado).toMatchObject({
      ultimoEstado: 'anomalia',
      precoCentimos: 10000,
      quarentenaCentimos: 4000,
      ultimaVerificacaoOkEm: '2026-12-14T03:10:00.000Z',
    })
    const dia2 = new Date('2026-12-16T03:10:00.000Z')
    const r2 = registarTentativa(r1.estado, OF, ok(4000), ctx(dia2))
    expect(r2.estado).toMatchObject({ ultimoEstado: 'ok', precoCentimos: 4000, precoAnteriorCentimos: 10000 })
    expect(r2.estado.quarentenaCentimos).toBeUndefined()
    expect(r2.estado.ultimoErro).toBeUndefined()
    expect(r2.episodio).toEqual({ ofertaId: OF, desde: dia2.toISOString(), precoCentimos: 4000, disponibilidade: 'disponivel' })
  })

  it('preço mais do dobro também fica em quarentena; 50 % e 200 % exatos são aceites', () => {
    expect(registarTentativa(valido(10000), OF, ok(20001), ctx(t0)).estado.ultimoEstado).toBe('anomalia')
    expect(registarTentativa(valido(10000), OF, ok(20000), ctx(t0)).estado.ultimoEstado).toBe('ok')
    expect(registarTentativa(valido(10000), OF, ok(5000), ctx(t0)).estado.ultimoEstado).toBe('ok')
  })

  it('preço por ml abaixo de metade da mediana das outras lojas fica em quarentena', () => {
    // 100 ml a 50,00 € = 50 cêntimos/ml; mediana das outras = 110 → metade = 55.
    expect(registarTentativa(undefined, OF, ok(5000), ctx(t0, [100, 110, 120])).estado.ultimoEstado).toBe('anomalia')
    expect(registarTentativa(undefined, OF, ok(5600), ctx(t0, [100, 110, 120])).estado.ultimoEstado).toBe('ok')
    // Com menos de 2 outras lojas, a regra não se aplica.
    expect(registarTentativa(undefined, OF, ok(5000), ctx(t0, [110])).estado.ultimoEstado).toBe('ok')
  })

  it('5xx: duas novas tentativas espaçadas de 15 min, depois espera pelo ciclo seguinte', () => {
    const f: Avaliacao = { tipo: 'falha', estado: 'erro_http', mensagem: 'HTTP 503', codigoHttp: 503, temporaria: true }
    const r1 = registarTentativa(valido(2019), OF, f, ctx(t0))
    expect(r1.estado).toMatchObject({ falhasTemporarias: 1, proximaTentativaEm: minutos(15).toISOString() })
    const r2 = registarTentativa(r1.estado, OF, f, ctx(minutos(15)))
    expect(r2.estado).toMatchObject({ falhasTemporarias: 2, proximaTentativaEm: minutos(30).toISOString() })
    const r3 = registarTentativa(r2.estado, OF, f, ctx(minutos(30)))
    expect(r3.estado.falhasTemporarias).toBe(3)
    expect(r3.estado.proximaTentativaEm).toBeUndefined()
    // No ciclo seguinte, a contagem recomeça.
    const r4 = registarTentativa(r3.estado, OF, f, ctx(new Date('2026-12-16T03:10:00.000Z')))
    expect(r4.estado).toMatchObject({ falhasTemporarias: 1, proximaTentativaEm: '2026-12-16T03:25:00.000Z' })
    expect(r4.estado.precoCentimos).toBe(2019)
    // Um êxito limpa a contagem e o erro.
    const r5 = registarTentativa(r4.estado, OF, ok(2019), ctx(new Date('2026-12-16T03:25:00.000Z')))
    expect(r5.estado.falhasTemporarias).toBe(0)
    expect(r5.estado.proximaTentativaEm).toBeUndefined()
    expect(r5.estado.codigoHttp).toBeUndefined()
    expect(r5.estado.ultimoErro).toBeUndefined()
  })

  it('esgotado sem preço é aceite e cria episódio de esgotado', () => {
    const r = registarTentativa(valido(2019), OF, ok(undefined, 'esgotado'), ctx(t0))
    expect(r.estado).toMatchObject({ ultimoEstado: 'ok', disponibilidade: 'esgotado', ultimaVerificacaoOkEm: t0.toISOString() })
    expect(r.episodio).toEqual({ ofertaId: OF, desde: t0.toISOString(), disponibilidade: 'esgotado' })
    // Continua esgotado no dia seguinte: sem episódio novo.
    const r2 = registarTentativa(r.estado, OF, ok(undefined, 'esgotado'), ctx(new Date('2026-12-16T03:10:00.000Z')))
    expect(r2.episodio).toBeUndefined()
  })

  it('disponível sem preço, ou preço fora de 1 € a 2000 €, é erro de leitura', () => {
    expect(registarTentativa(valido(2019), OF, ok(undefined), ctx(t0)).estado).toMatchObject({
      ultimoEstado: 'erro_leitura',
      precoCentimos: 2019,
    })
    expect(registarTentativa(undefined, OF, ok(99), ctx(t0)).estado.ultimoEstado).toBe('erro_leitura')
    expect(registarTentativa(undefined, OF, ok(200_001), ctx(t0)).estado.ultimoEstado).toBe('erro_leitura')
    expect(registarTentativa(undefined, OF, ok(200_000), ctx(t0)).estado.ultimoEstado).toBe('ok')
  })

  it('ligação que passa a mostrar outro produto: variante_nao_confirmada, preço não muda', () => {
    const f: Avaliacao = {
      tipo: 'falha',
      estado: 'variante_nao_confirmada',
      mensagem: 'EAN diferente: 3348901250153',
      temporaria: false,
    }
    const r = registarTentativa(valido(6930), OF, f, ctx(t0))
    expect(r.episodio).toBeUndefined()
    expect(r.estado).toMatchObject({
      precoCentimos: 6930,
      ultimoEstado: 'variante_nao_confirmada',
      ultimoErro: 'EAN diferente: 3348901250153',
      ultimaVerificacaoOkEm: '2026-12-14T03:10:00.000Z',
    })
  })
})
