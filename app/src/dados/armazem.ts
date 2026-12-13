import { openDB, type IDBPDatabase } from 'idb'
import type { CatalogoPublicado } from '@core/dados/esquemas'

/** A última cópia válida do catálogo e o momento em que este aparelho a obteve. */
export interface CopiaLocal {
  catalogo: CatalogoPublicado
  obtidoEm: string
}

export interface Armazem {
  ler(): Promise<CopiaLocal | undefined>
  guardar(copia: CopiaLocal): Promise<void>
}

const BASE = 'perfume-advisor'
const COPIAS = 'copias'
const CHAVE = 'catalogo'

export function criarArmazemIndexedDB(): Armazem {
  let ligacao: Promise<IDBPDatabase> | undefined
  const abrir = () =>
    (ligacao ??= openDB(BASE, 1, {
      upgrade(db) {
        db.createObjectStore(COPIAS)
      },
    }))

  return {
    async ler() {
      return (await (await abrir()).get(COPIAS, CHAVE)) as CopiaLocal | undefined
    },
    async guardar(copia) {
      await (await abrir()).put(COPIAS, copia, CHAVE)
    },
  }
}
