import { useRegisterSW } from 'virtual:pwa-register/react'

const UMA_HORA = 60 * 60 * 1000

/** Avisa quando há uma versão nova da app. Só atualiza quando se carrega em «Atualizar». */
export function AvisoNovaVersao() {
  const {
    needRefresh: [haNovaVersao, setHaNovaVersao],
    updateServiceWorker,
  } = useRegisterSW({
    // Uma app instalada pode ficar aberta dias seguidos: procura versões novas de hora a hora.
    onRegisteredSW(_url, registo) {
      if (registo) setInterval(() => void registo.update(), UMA_HORA)
    },
  })

  if (!haNovaVersao) return null

  return (
    <section
      aria-label="Atualização da app"
      aria-live="polite"
      className="fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-3 rounded-2xl bg-texto px-4 py-3 text-fundo shadow-lg md:inset-x-auto md:right-6 md:bottom-6"
    >
      <p className="flex-1 text-sm">Nova versão disponível</p>
      <button
        type="button"
        onClick={() => setHaNovaVersao(false)}
        className="rounded-full px-3 py-1.5 text-sm opacity-75 transition-opacity duration-200 hover:opacity-100"
      >
        Agora não
      </button>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="rounded-full bg-fundo px-3.5 py-1.5 text-sm font-medium text-texto"
      >
        Atualizar
      </button>
    </section>
  )
}
