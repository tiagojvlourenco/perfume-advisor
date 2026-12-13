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
