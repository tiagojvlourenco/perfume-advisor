// Substituto de `virtual:pwa-register/react` nos testes (o módulo real só existe no build do Vite).
import { useState } from 'react'

export function useRegisterSW() {
  return {
    needRefresh: useState(false),
    offlineReady: useState(false),
    updateServiceWorker: async (_recarregar?: boolean) => {},
  }
}
