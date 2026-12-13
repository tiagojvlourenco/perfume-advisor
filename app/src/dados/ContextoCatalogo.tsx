import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { criarArmazemIndexedDB } from './armazem'
import { carregarCatalogo, type ResultadoCarga } from './repositorio'

export type EstadoCatalogo = { estado: 'a_carregar' } | ResultadoCarga

const Contexto = createContext<EstadoCatalogo>({ estado: 'a_carregar' })

let armazem: ReturnType<typeof criarArmazemIndexedDB> | undefined
function carregarPublicado(): Promise<ResultadoCarga> {
  armazem ??= criarArmazemIndexedDB()
  return carregarCatalogo({ url: `${import.meta.env.BASE_URL}dados/catalogo.json`, armazem })
}

/** Carrega o catálogo ao abrir a app e volta a tentar quando o aparelho recupera a ligação. */
export function ProvedorCatalogo({
  children,
  carregar = carregarPublicado,
}: {
  children: ReactNode
  carregar?: () => Promise<ResultadoCarga>
}) {
  const [estado, setEstado] = useState<EstadoCatalogo>({ estado: 'a_carregar' })

  useEffect(() => {
    let ultimo = 0
    let ativo = true
    const atualizar = () => {
      const pedido = ++ultimo
      void carregar().then((r) => {
        // Ignora respostas de pedidos anteriores que cheguem fora de ordem.
        if (ativo && pedido === ultimo) setEstado(r)
      })
    }
    atualizar()
    window.addEventListener('online', atualizar)
    return () => {
      ativo = false
      window.removeEventListener('online', atualizar)
    }
  }, [carregar])

  return <Contexto.Provider value={estado}>{children}</Contexto.Provider>
}

export function useCatalogo(): EstadoCatalogo {
  return useContext(Contexto)
}
