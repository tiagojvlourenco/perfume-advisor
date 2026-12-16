// Modo de teste (MODO=sonda), antes do serviço completo: lê uma página conhecida de cada loja, primeiro
// uma por execução, depois duas e três, e regista o que obteve. O Worker não consegue medir o próprio
// CPU: um lote que excede o limite não chega ao fim, e fica registado como interrompido na execução
// seguinte. Essa falta é a medida. No fim publica dados/execucoes/sonda.json e pára.
// As páginas fixas foram confirmadas como permitidas pelo robots.txt de cada loja (Fase 0 e Tarefa 2).
import { formatarData } from '../../core/formatacao'
import { LEITORES } from '../../core/precos/lojas'
import type { DependenciasCiclo } from './ciclo'
import { pedirPagina } from './pedido'

export const PAGINAS_SONDA: Record<string, string> = {
  primor: 'https://pt.primor.eu/pt_pt/calvin-klein-ck-one-colonia-unisex-111565.html',
  notino: 'https://www.notino.pt/hermes/un-jardin-sur-le-nil-eau-de-toilette-unissexo/p-80857/',
  'perfumes-companhia': 'https://www.perfumesecompanhia.pt/pt/dior-sauvage-eau-de-parfum/407225.html',
  douglas: 'https://www.douglas.pt/p/dior-sauvage-eau-de-toilette-876970',
}

export const LOTES: string[][] = [
  ['primor'],
  ['notino'],
  ['perfumes-companhia'],
  ['douglas'],
  ['primor', 'notino'],
  ['perfumes-companhia', 'douglas'],
  ['primor', 'notino', 'perfumes-companhia'],
  ['notino', 'perfumes-companhia', 'douglas'],
]

interface PaginaSonda {
  lojaId: string
  codigo: number
  bytes: number
  completo: boolean
  ofertasLidas: number
  comPreco: number
  comEan: number
  comVolume: number
  precoCentimos?: number
  erro?: string
}

async function sondar(lojaId: string, buscar: typeof fetch): Promise<PaginaSonda> {
  const url = PAGINAS_SONDA[lojaId]!
  const leitor = LEITORES[lojaId]
  const vazio = { lojaId, bytes: 0, completo: false, ofertasLidas: 0, comPreco: 0, comEan: 0, comVolume: 0 }
  const r = await pedirPagina(url, leitor, buscar)
  if (r.tipo === 'http') return { ...vazio, codigo: r.codigo }
  if (r.tipo === 'bloqueio') return r.codigo ? { ...vazio, codigo: r.codigo } : { ...vazio, codigo: 0, erro: 'página de desafio anti-robô' }
  if (r.tipo === 'falha_rede') return { ...vazio, codigo: 0, erro: r.mensagem }
  const lidas = leitor?.ler(r.texto, url) ?? []
  const daLigacao = lidas.find((l) => l.daLigacao) ?? lidas[0]
  return {
    lojaId,
    codigo: 200,
    bytes: r.bytes,
    completo: r.completo,
    ofertasLidas: lidas.length,
    comPreco: lidas.filter((l) => l.precoCentimos !== undefined).length,
    comEan: lidas.filter((l) => l.ean !== undefined).length,
    comVolume: lidas.filter((l) => l.volumeMl !== undefined).length,
    ...(daLigacao?.precoCentimos !== undefined ? { precoCentimos: daLigacao.precoCentimos } : {}),
  }
}

export async function executarSonda(dep: DependenciasCiclo, agora: Date): Promise<'sonda' | 'nada'> {
  const { armazem, github } = dep
  const controlo = await armazem.lerControlo()
  if (controlo.sondaPublicadaEm) return 'nada'
  const linhas = await armazem.lerSonda()

  // O lote anterior começou e não gravou a sua linha: foi interrompido.
  const emCurso = controlo.sondaEmCurso
  if (emCurso && emCurso.lote === linhas.length) {
    const linha = { lote: emCurso.lote, inicio: emCurso.inicio, interrompido: true, paginas: [] }
    await armazem.guardarSonda(linha)
    linhas.push(linha)
  }

  const iso = agora.toISOString()
  if (linhas.length >= LOTES.length) {
    const ficheiros = { 'dados/execucoes/sonda.json': `${JSON.stringify({ publicadoEm: iso, lotes: linhas }, null, 2)}\n` }
    if ((await github.publicar(ficheiros, `Preços: resultado do teste real de ${formatarData(iso)}`)) === 'publicado') {
      await armazem.guardarControlo({ sondaPublicadaEm: iso, sondaEmCurso: undefined })
    }
    return 'sonda'
  }

  const lote = linhas.length
  await armazem.guardarControlo({ sondaEmCurso: { lote, inicio: iso } })
  const paginas: PaginaSonda[] = []
  for (const lojaId of LOTES[lote]!) paginas.push(await sondar(lojaId, dep.buscar))
  await armazem.guardarSonda({ lote, inicio: iso, paginas })
  await armazem.guardarControlo({ sondaEmCurso: undefined })
  return 'sonda'
}
