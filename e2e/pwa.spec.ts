import { expect, test } from '@playwright/test'

test('o manifest descreve a app e os ícones existem', async ({ request }) => {
  const resposta = await request.get('manifest.webmanifest')
  expect(resposta.status()).toBe(200)
  const manifest = await resposta.json()
  expect(manifest).toMatchObject({
    name: 'Perfume Advisor',
    short_name: 'Perfumes',
    scope: '/perfume-advisor/',
    start_url: '/perfume-advisor/',
    display: 'standalone',
    lang: 'pt-PT',
  })
  expect(manifest.icons).toHaveLength(3)
  for (const icone of manifest.icons as Array<{ src: string }>) {
    expect((await request.get(icone.src)).status(), icone.src).toBe(200)
  }
})

test('a página tem o manifest, o ícone do iPhone e os ecrãs de arranque', async ({ page, request }) => {
  await page.goto('./')
  await expect(page.locator('link[rel=manifest]')).toHaveCount(1)
  const icone = await page.locator('link[rel=apple-touch-icon]').getAttribute('href')
  expect((await request.get(icone!)).status()).toBe(200)
  const arranque = page.locator('link[rel=apple-touch-startup-image]')
  await expect(arranque).toHaveCount(24)
  const primeiro = await arranque.first().getAttribute('href')
  expect((await request.get(primeiro!)).status()).toBe(200)
})
