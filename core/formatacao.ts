const FUSO = 'Europe/Lisbon'

const formatoDataHora = new Intl.DateTimeFormat('pt-PT', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const formatoData = new Intl.DateTimeFormat('pt-PT', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

function partes(formato: Intl.DateTimeFormat, iso: string): Record<string, string> {
  const resultado: Record<string, string> = {}
  for (const p of formato.formatToParts(new Date(iso))) resultado[p.type] = p.value
  return resultado
}

/** «13/12 às 09:12», na hora de Lisboa. */
export function formatarDataHora(iso: string): string {
  const p = partes(formatoDataHora, iso)
  return `${p.day}/${p.month} às ${p.hour}:${p.minute}`
}

/** «09:12», na hora de Lisboa. */
export function formatarHora(iso: string): string {
  const p = partes(formatoDataHora, iso)
  return `${p.hour}:${p.minute}`
}

/** «13/12/2026», na data de Lisboa. */
export function formatarData(iso: string): string {
  const p = partes(formatoData, iso)
  return `${p.day}/${p.month}/${p.year}`
}

const euros = (centimos: number) => (Math.round(centimos) / 100).toFixed(2).replace('.', ',')

/** «69,30 €» (com espaço inquebrável antes do €). */
export function formatarPreco(centimos: number): string {
  return `${euros(centimos)} €`
}

/** «0,69 €/ml», a partir de cêntimos por ml. */
export function formatarPrecoMl(centimosPorMl: number): string {
  return `${euros(centimosPorMl)} €/ml`
}

/** «−17 %» ou «+5 %», arredondado à unidade; nada quando arredonda a zero. */
export function formatarVariacao(percentagem: number): string | undefined {
  const r = Math.round(percentagem)
  if (r === 0) return undefined
  return `${r < 0 ? '−' : '+'}${Math.abs(r)} %`
}
