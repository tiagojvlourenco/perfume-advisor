import type { ReactNode } from 'react'

/** Moldura comum a todos os ecrãs: título principal e conteúdo. */
export function Ecra({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h1 className="font-titulo text-4xl font-semibold tracking-tight md:text-5xl">{titulo}</h1>
      {children}
    </section>
  )
}
