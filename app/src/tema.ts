export type PreferenciaTema = 'automatico' | 'claro' | 'escuro'
export type Tema = 'claro' | 'escuro'

const CHAVE = 'pa.tema'
const CONSULTA_ESCURO = '(prefers-color-scheme: dark)'
const COR_SISTEMA: Record<Tema, string> = { claro: '#FAF8F4', escuro: '#0F0F0E' }

export function resolverTema(preferencia: PreferenciaTema, sistemaEscuro: boolean): Tema {
  if (preferencia === 'automatico') return sistemaEscuro ? 'escuro' : 'claro'
  return preferencia
}

export function lerPreferenciaTema(): PreferenciaTema {
  try {
    const valor = localStorage.getItem(CHAVE)
    return valor === 'claro' || valor === 'escuro' ? valor : 'automatico'
  } catch {
    return 'automatico'
  }
}

export function guardarPreferenciaTema(preferencia: PreferenciaTema): void {
  try {
    if (preferencia === 'automatico') localStorage.removeItem(CHAVE)
    else localStorage.setItem(CHAVE, preferencia)
  } catch {
    // Sem armazenamento (modo privado): a escolha vale só nesta sessão.
  }
}

export function aplicarTema(tema: Tema): void {
  document.documentElement.dataset.tema = tema
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = COR_SISTEMA[tema]
  }
}

function sistemaEscuro(): boolean {
  return typeof matchMedia === 'function' && matchMedia(CONSULTA_ESCURO).matches
}

/** Aplica o tema guardado e acompanha o sistema enquanto a preferência for «automático». */
export function iniciarTema(): () => void {
  aplicarTema(resolverTema(lerPreferenciaTema(), sistemaEscuro()))
  if (typeof matchMedia !== 'function') return () => {}
  const consulta = matchMedia(CONSULTA_ESCURO)
  const aoMudar = (e: { matches: boolean }) => {
    if (lerPreferenciaTema() === 'automatico') aplicarTema(resolverTema('automatico', e.matches))
  }
  consulta.addEventListener('change', aoMudar)
  return () => consulta.removeEventListener('change', aoMudar)
}

/** Guarda a escolha feita nas Definições e aplica-a de imediato. */
export function escolherTema(preferencia: PreferenciaTema): void {
  guardarPreferenciaTema(preferencia)
  aplicarTema(resolverTema(preferencia, sistemaEscuro()))
}
