const FORMATO_EAN = /^(\d{8}|\d{13})$/

/** Verdadeiro se o código tem 8 ou 13 algarismos e o dígito de controlo (GS1) está certo. */
export function eanValido(codigo: string): boolean {
  if (!FORMATO_EAN.test(codigo)) return false
  const digitos = [...codigo].map(Number)
  const controlo = digitos.pop()!
  // Da direita para a esquerda, os algarismos alternam entre peso 3 e peso 1.
  const soma = digitos.reverse().reduce((total, d, i) => total + d * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (soma % 10)) % 10 === controlo
}

export function eanBemFormado(codigo: string): boolean {
  return FORMATO_EAN.test(codigo)
}

/**
 * Converte um GTIN lido numa loja para o EAN-13 usado no catálogo: tira o que não é algarismo,
 * acrescenta um 0 a um GTIN-12 (UPC) e tira o 0 inicial a um GTIN-14. Devolve `undefined` se não for válido.
 */
export function normalizarGtin(codigo: string): string | undefined {
  let d = codigo.replace(/\D/g, '')
  if (d.length === 12) d = `0${d}`
  else if (d.length === 14 && d.startsWith('0')) d = d.slice(1)
  return eanValido(d) ? d : undefined
}
