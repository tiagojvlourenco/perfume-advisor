import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Sem `globals: true`, a Testing Library não limpa o ecrã sozinha entre testes.
afterEach(() => cleanup())

// O jsdom não implementa o deslocamento da janela, que o ScrollRestoration do router usa.
if (typeof window !== 'undefined') window.scrollTo = () => {}
