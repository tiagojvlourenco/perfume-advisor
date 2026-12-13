// Valida dados/ (esquemas + integridade). Sai com código 1 se houver problemas.
import { imprimirProblemas, lerDados, PASTA_DADOS } from './lib/ler-dados'

const { dados, problemas } = await lerDados(PASTA_DADOS)
if (!dados || problemas.length > 0) {
  imprimirProblemas(problemas)
  process.exit(1)
}
const n = dados.perfumes.length
console.log(`✓ Dados válidos (${n} ${n === 1 ? 'perfume' : 'perfumes'})`)
