// Leitura das páginas das lojas: em fluxo, só até haver os dados precisos, sem passar dos limites.

/**
 * Lê o corpo em UTF-8, pedaço a pedaço. Depois de cada pedaço chama `completo(texto, desde)`, com `desde`
 * no início desse pedaço; quando dá verdadeiro, ou ao chegar a `limiteBytes`, cancela o resto do corpo.
 */
export async function lerCorpoAte(
  corpo: ReadableStream<Uint8Array>,
  completo: (texto: string, desde: number) => boolean,
  limiteBytes = 2_000_000,
): Promise<{ texto: string; bytes: number; completo: boolean; truncado: boolean }> {
  const leitor = corpo.getReader()
  const descodificador = new TextDecoder('utf-8')
  let texto = ''
  let bytes = 0
  try {
    for (;;) {
      const { done, value } = await leitor.read()
      if (done) {
        texto += descodificador.decode()
        return { texto, bytes, completo: false, truncado: false }
      }
      const resta = limiteBytes - bytes
      const pedaco = value.length > resta ? value.subarray(0, resta) : value
      bytes += pedaco.length
      const desde = texto.length
      texto += descodificador.decode(pedaco, { stream: true })
      if (completo(texto, desde)) {
        await leitor.cancel()
        return { texto, bytes, completo: true, truncado: false }
      }
      if (bytes >= limiteBytes) {
        texto += descodificador.decode()
        await leitor.cancel()
        return { texto, bytes, completo: false, truncado: true }
      }
    }
  } finally {
    leitor.releaseLock()
  }
}

const MARCAS_DESAFIO = [
  'captcha',
  'cf-chl',
  'just a moment',
  'access denied',
  'datadome',
  'px-captcha',
  'perimeterx',
  'are you a robot',
]

/** Verdadeiro se a página parece um desafio anti-robô (que nunca se tenta contornar). */
export function pareceDesafio(texto: string): boolean {
  const t = texto.toLowerCase()
  return MARCAS_DESAFIO.some((m) => t.includes(m))
}

/** Todos os blocos `<script type="application/ld+json">` com JSON válido; os inválidos são ignorados. */
export function blocosJsonLd(texto: string): unknown[] {
  const blocos: unknown[] = []
  const padrao = /<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  for (const m of texto.matchAll(padrao)) {
    try {
      blocos.push(JSON.parse(m[1]!))
    } catch {
      // Bloco mal formado: a página fica sem esses dados, sem adivinhar.
    }
  }
  return blocos
}
