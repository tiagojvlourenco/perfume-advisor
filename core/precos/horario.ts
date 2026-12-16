// Horário do ciclo diário de verificação: começa às 03:00 de Lisboa, com ou sem hora de verão.

const FUSO = 'Europe/Lisbon'
const HORA_CICLO = 3

const formato = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function partesEmLisboa(ms: number) {
  const p = Object.fromEntries(formato.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return { ano: +p.year!, mes: +p.month!, dia: +p.day!, hora: +p.hour!, minuto: +p.minute!, segundo: +p.second! }
}

/** Diferença, em ms, entre a hora de Lisboa e a hora UTC no instante dado. */
function desvioEm(ms: number): number {
  const p = partesEmLisboa(ms)
  return Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo) - Math.floor(ms / 1000) * 1000
}

/** Instante UTC em que eram 03:00 em Lisboa no dia de calendário (de Lisboa) dado. */
function tresDaManha(ano: number, mes: number, dia: number): number {
  const comoSeFosseUtc = Date.UTC(ano, mes - 1, dia, HORA_CICLO)
  // As mudanças de hora em Lisboa são à 01:00 UTC, por isso as 03:00 locais existem sempre e são únicas.
  const aproximado = comoSeFosseUtc - desvioEm(comoSeFosseUtc)
  return comoSeFosseUtc - desvioEm(aproximado)
}

/** O instante mais recente, não posterior a `agora`, em que eram 03:00 em Lisboa. */
export function inicioDoCiclo(agora: Date): Date {
  const p = partesEmLisboa(agora.getTime())
  const hoje = tresDaManha(p.ano, p.mes, p.dia)
  if (hoje <= agora.getTime()) return new Date(hoje)
  const ontem = new Date(Date.UTC(p.ano, p.mes - 1, p.dia - 1))
  return new Date(tresDaManha(ontem.getUTCFullYear(), ontem.getUTCMonth() + 1, ontem.getUTCDate()))
}

/**
 * Verdadeiro quando a oferta deve ser verificada agora: nunca foi tentada, a última tentativa foi
 * antes do ciclo de hoje, chegou a hora de repetir uma falha temporária, ou houve um pedido manual depois.
 */
export function ofertaDevida(
  e: { ultimaTentativaEm?: string; proximaTentativaEm?: string } | undefined,
  agora: Date,
  pedidoManualEm?: string,
): boolean {
  if (!e?.ultimaTentativaEm) return true
  const ultima = Date.parse(e.ultimaTentativaEm)
  if (ultima < inicioDoCiclo(agora).getTime()) return true
  if (e.proximaTentativaEm && Date.parse(e.proximaTentativaEm) <= agora.getTime()) return true
  return pedidoManualEm !== undefined && Date.parse(pedidoManualEm) > ultima
}
