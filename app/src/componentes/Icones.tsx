export type NomeIcone = 'inicio' | 'explorar' | 'comparar' | 'favoritos' | 'colecao' | 'definicoes'

// Ícones próprios, de traço fino, desenhados numa grelha de 24 px.
const TRACOS: Record<NomeIcone, React.ReactNode> = {
  inicio: <path d="M3.5 10.5 12 3.5l8.5 7V20a.5.5 0 0 1-.5.5h-5v-6h-6v6H4a.5.5 0 0 1-.5-.5z" />,
  explorar: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  comparar: <path d="M5 20.5v-8M12 20.5v-17M19 20.5v-11" />,
  favoritos: (
    <path d="M12 20s-7.5-4.6-8.6-9.6C2.7 7.2 4.8 4.5 7.8 4.5c1.8 0 3.2 1 4.2 2.6 1-1.6 2.4-2.6 4.2-2.6 3 0 5.1 2.7 4.4 5.9C19.5 15.4 12 20 12 20z" />
  ),
  colecao: (
    <>
      <path d="M9.5 3.5h5v3h-5z" />
      <path d="M6.5 11a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3v8a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19z" />
      <path d="M10 6.5V8M14 6.5V8" />
    </>
  ),
  definicoes: (
    <>
      <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="17" r="2" />
    </>
  ),
}

export function Icone({ nome, className = 'size-6' }: { nome: NomeIcone; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {TRACOS[nome]}
    </svg>
  )
}
