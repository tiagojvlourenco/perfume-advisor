// Valida dados/ e gera app/public/dados/catalogo.json, o pacote que a app descarrega.
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { construirCatalogo } from '../core/dados/catalogo'
import { imprimirProblemas, lerDados, PASTA_DADOS } from './lib/ler-dados'

const SAIDA = resolve(import.meta.dirname, '../app/public/dados/catalogo.json')

const { dados, problemas } = await lerDados(PASTA_DADOS)
if (!dados || problemas.length > 0) {
  imprimirProblemas(problemas)
  process.exit(1)
}
const catalogo = construirCatalogo(dados, new Date())
await mkdir(dirname(SAIDA), { recursive: true })
await writeFile(SAIDA, JSON.stringify(catalogo))
const n = catalogo.perfumes.length
console.log(`✓ catalogo.json gerado (${n} ${n === 1 ? 'perfume publicado' : 'perfumes publicados'})`)
