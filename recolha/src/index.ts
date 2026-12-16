// Ponto de entrada do Worker: a execução de cada minuto (Cron Trigger) e os pedidos manuais.
import type { Ambiente } from './ambiente'
import { criarArmazemD1 } from './armazem-d1'
import type { ArmazemRecolha } from './armazem'
import { executarMinuto } from './ciclo'
import { criarGithub } from './github'
import { tratarPedido } from './http'

const buscar: typeof fetch = (...a) => fetch(...a)

/** Corre `f`; numa base ainda sem tabelas (a primeira execução), cria-as e corre de novo. */
async function comTabelas<T>(armazem: ArmazemRecolha, f: () => Promise<T>): Promise<T> {
  try {
    return await f()
  } catch (e) {
    if (!/no such table/i.test(e instanceof Error ? e.message : String(e))) throw e
    await armazem.preparar()
    return f()
  }
}

export default {
  async scheduled(controlo, env) {
    const armazem = criarArmazemD1(env.BD)
    const dep = { armazem, github: criarGithub(env.GITHUB_TOKEN, env.REPOSITORIO, buscar), buscar, ambiente: env }
    await comTabelas(armazem, () => executarMinuto(dep, new Date(controlo.scheduledTime)))
  },

  async fetch(pedido, env) {
    const armazem = criarArmazemD1(env.BD)
    return comTabelas(armazem, () => tratarPedido(pedido, { armazem, ambiente: env }, new Date()))
  },
} satisfies ExportedHandler<Ambiente>
