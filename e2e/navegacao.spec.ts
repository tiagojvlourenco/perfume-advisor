import { expect, test } from '@playwright/test'

const SECOES = ['Início', 'Explorar', 'Comparar', 'Favoritos', 'Coleção']
const navegacao = (page: import('@playwright/test').Page) =>
  page.getByRole('navigation', { name: 'Secções principais' })

test('abre cada secção pela barra', async ({ page }) => {
  await page.goto('./')
  for (const secao of SECOES) {
    await navegacao(page).getByRole('link', { name: secao }).click()
    await expect(page.getByRole('heading', { level: 1, name: secao })).toBeVisible()
    await expect(navegacao(page).getByRole('link', { name: secao })).toHaveAttribute('aria-current', 'page')
  }
})

test('abre diretamente #/colecao', async ({ page }) => {
  await page.goto('#/colecao')
  await expect(page.getByRole('heading', { level: 1, name: 'Coleção' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Coleção' })).toBeVisible()
})

test('em iPhone, barra em baixo e lateral escondida; em computador, o contrário', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible()
  const nav = (await navegacao(page).boundingBox())!
  const janela = page.viewportSize()!
  if (janela.width < 768) {
    expect(nav.width).toBe(janela.width)
    expect(Math.round(nav.y + nav.height)).toBe(janela.height)
  } else {
    const main = (await page.locator('main').boundingBox())!
    expect(nav.width).toBeLessThanOrEqual(220)
    expect(nav.x + nav.width).toBeLessThanOrEqual(main.x + 1)
    expect(nav.y).toBeLessThan(janela.height / 2)
  }
})

test('o último elemento do conteúdo não fica tapado pela barra inferior', async ({ page }) => {
  test.skip(test.info().project.name !== 'iphone', 'só se aplica à barra inferior do telemóvel')
  await page.goto('#/colecao')
  await expect(page.getByRole('heading', { level: 1, name: 'Coleção' })).toBeVisible()
  // Conteúdo comprido, como terá a lista do catálogo: o último bloco tem de ficar acima da barra.
  await page.evaluate(() => {
    const ultimo = document.createElement('div')
    ultimo.id = 'ultimo'
    ultimo.style.height = '40px'
    const longo = document.createElement('div')
    longo.style.height = '2000px'
    document.querySelector('main')!.append(longo, ultimo)
    window.scrollTo(0, document.documentElement.scrollHeight)
  })
  const ultimo = (await page.locator('#ultimo').boundingBox())!
  const nav = (await navegacao(page).boundingBox())!
  expect(ultimo.y + ultimo.height).toBeLessThanOrEqual(nav.y)
})
