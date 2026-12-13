// Desenha os ícones e os ecrãs de arranque do iPhone com o Chromium do Playwright
// e atualiza a lista de ecrãs de arranque em app/index.html.
// Correr com: npm run icones
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const RAIZ = resolve(import.meta.dirname, '..')
const PUBLICO = resolve(RAIZ, 'app/public')
const INDEX = resolve(RAIZ, 'app/index.html')

const COR = {
  claro: { fundo: '#FAF8F4', texto: '#141414' },
  escuro: { fundo: '#0F0F0E', texto: '#F2EEE7' },
  icone: { fundo: '#141414', texto: '#F2EEE7', dourado: '#A8874F' },
} as const

/** Ecrãs do iPhone: largura e altura em pontos CSS, e escala. A mesma lista da Evolve. */
const ECRAS: ReadonlyArray<[number, number, number]> = [
  [440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3],
  [375, 812, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [375, 667, 2], [320, 568, 2],
]

const require = createRequire(import.meta.url)
async function fonte(peso: 500 | 600): Promise<string> {
  const ficheiro = require.resolve(`@fontsource/cormorant-garamond/files/cormorant-garamond-latin-${peso}-normal.woff2`)
  const dados = await readFile(ficheiro)
  return `@font-face{font-family:'Cormorant Garamond';font-weight:${peso};src:url(data:font/woff2;base64,${dados.toString('base64')}) format('woff2')}`
}

function paginaIcone(estilos: string, escalaConteudo: number): string {
  // Desenhado em 512 px; a escala reduz o conteúdo para caber na zona segura do «maskable».
  return `<!doctype html><html><head><style>${estilos}
    html,body{margin:0;width:100vw;height:100vh;background:${COR.icone.fundo}}
    .c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
       transform:scale(${escalaConteudo});transform-origin:center}
    .p{font:600 calc(100vw*0.56)/1 'Cormorant Garamond';color:${COR.icone.texto};margin-top:-4%}
    .t{width:calc(100vw*0.22);height:max(2px,calc(100vw*0.009));background:${COR.icone.dourado};margin-top:3%}
  </style></head><body><div class="c"><div class="p">P</div><div class="t"></div></div></body></html>`
}

function paginaArranque(estilos: string, tema: 'claro' | 'escuro'): string {
  return `<!doctype html><html><head><style>${estilos}
    html,body{margin:0;width:100vw;height:100vh;background:${COR[tema].fundo}}
    body{display:flex;flex-direction:column;align-items:center;justify-content:center}
    .n{font:500 34px/1 'Cormorant Garamond';letter-spacing:.02em;color:${COR[tema].texto}}
    .t{width:44px;height:1px;background:${COR.icone.dourado};margin-top:18px}
  </style></head><body><div class="n">Perfume Advisor</div><div class="t"></div></body></html>`
}

function ligacoesArranque(): string {
  const linhas: string[] = []
  for (const tema of ['claro', 'escuro'] as const) {
    const esquema = tema === 'claro' ? 'light' : 'dark'
    for (const [l, a, s] of ECRAS) {
      const media = `(device-width: ${l}px) and (device-height: ${a}px) and (-webkit-device-pixel-ratio: ${s}) and (orientation: portrait) and (prefers-color-scheme: ${esquema})`
      linhas.push(`    <link rel="apple-touch-startup-image" media="${media}" href="/arranque/${tema}-${l * s}x${a * s}.png" />`)
    }
  }
  return linhas.join('\n')
}

const estilos = (await fonte(500)) + (await fonte(600))
await mkdir(resolve(PUBLICO, 'icones'), { recursive: true })
await mkdir(resolve(PUBLICO, 'arranque'), { recursive: true })

const browser = await chromium.launch()
try {
  const icones: Array<[string, number, number]> = [
    ['icone-180.png', 180, 0.92],
    ['icone-192.png', 192, 0.92],
    ['icone-512.png', 512, 0.92],
    ['icone-512-maskable.png', 512, 0.72],
  ]
  for (const [nome, tamanho, escala] of icones) {
    const pagina = await browser.newPage({ viewport: { width: tamanho, height: tamanho } })
    await pagina.setContent(paginaIcone(estilos, escala))
    await pagina.evaluate(() => document.fonts.ready)
    await pagina.screenshot({ path: resolve(PUBLICO, 'icones', nome) })
    await pagina.close()
  }
  for (const tema of ['claro', 'escuro'] as const) {
    for (const [l, a, s] of ECRAS) {
      const pagina = await browser.newPage({ viewport: { width: l, height: a }, deviceScaleFactor: s })
      await pagina.setContent(paginaArranque(estilos, tema))
      await pagina.evaluate(() => document.fonts.ready)
      await pagina.screenshot({ path: resolve(PUBLICO, 'arranque', `${tema}-${l * s}x${a * s}.png`) })
      await pagina.close()
    }
  }
} finally {
  await browser.close()
}

const html = await readFile(INDEX, 'utf8')
const inicio = '<!-- arranque:inicio -->'
const fim = '<!-- arranque:fim -->'
const i = html.indexOf(inicio)
const f = html.indexOf(fim)
if (i < 0 || f < i) throw new Error(`app/index.html tem de ter os marcadores ${inicio} e ${fim}`)
await writeFile(INDEX, `${html.slice(0, i + inicio.length)}\n${ligacoesArranque()}\n    ${html.slice(f)}`)
console.log(`✓ 4 ícones e ${ECRAS.length * 2} ecrãs de arranque gerados; app/index.html atualizado`)
