# Fase 3 — Preços: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preços reais e datados por tamanho, recolhidos automaticamente uma vez por dia no plano gratuito do Cloudflare, publicados no repositório e mostrados na ficha, em Comparar, no Início e na Gestão.

**Architecture:** A lógica é TypeScript puro em `core/precos/`, sem DOM e sem Zod: leitores das páginas de cada loja, confirmação da variante, máquina de estados de cada oferta e cálculo dos estados visíveis. Esta lógica é usada pelo serviço (`recolha/`, um Cloudflare Worker que corre todos os minutos, com uma base D1) e pela app. O serviço escreve só `dados/precos/`, `dados/execucoes/` e `dados/descoberta/resultado.json`, num *commit* por publicação. O CI já existente valida esses dados e publica o site.

**Tech Stack:** React 19.3, react-router 8.5, Zod 4.6 (só em `core/dados` e na app), Tailwind 4.3, Vitest 5, Playwright 1.63, Node 22 (`node:sqlite` nos testes do serviço), Cloudflare Workers + D1 (plano gratuito), `wrangler` 4.x e `@cloudflare/workers-types` 5.x.

**Spec:** `docs/superpowers/specs/2026-12-15-fase-3-precos-design.md` (aprovado a 15/12/2026), `docs/ARQUITETURA.md` §6 e `docs/FASE-0.md` §5–7.

## Global Constraints

- Texto visível em português europeu.
- Sem dados inventados. O que não tem fonte é «Informação não disponível».
- Sem contornar bloqueios, desafios anti-robô nem o robots.txt. Sem cookies nem sessões.
- Identificação enviada às lojas, exatamente: `PerfumeAdvisor/1.0 (verificação diária de preços para uso pessoal)`. Sem nome nem conta do utilizador.
- Credenciais só como segredos do Worker (`GITHUB_TOKEN`, `CHAVE_ATUALIZACAO`), nunca no repositório nem no código da app.
- O serviço escreve apenas `dados/precos/` (exceto `manuais.json`), `dados/execucoes/` e `dados/descoberta/resultado.json`.
- Limites do plano gratuito por execução: 10 ms de CPU, 50 pedidos de saída, 15 minutos.
- No máximo um pedido por loja por minuto. Leitura de cada página até 2 MB, 20 s e 3 redirecionamentos.
- Ciclo diário a partir das 03:00 de Lisboa (`Europe/Lisbon`). O agendamento do Cloudflare é em UTC.
- Estado «Atualizado»: a última verificação bem-sucedida tem menos de 1,5 × `intervaloHoras` da loja (36 h por defeito). Um preço «Manual» fica «Desatualizado» ao fim de 7 dias.
- Quarentena de um preço:
  - abaixo de 50 % ou acima de 200 % do último preço válido da mesma oferta;
  - ou com o preço por ml abaixo de metade da mediana das outras lojas para a mesma variante.
- Preço aceite: inteiro de cêntimos entre 100 e 200 000 (1 € a 2000 €), moeda EUR.
- Volume igual: diferença inferior a 0,5 ml.
- Só dependências novas: `@cloudflare/workers-types` (raiz, só tipos) e `wrangler` (só em `recolha/package.json`).
- Comandos: `npm run dados:validar`, `npm test`, `npm run tipos`, `npm run e2e`, `npm run build`.
- Importações de `core/` com `@core` na app e caminhos relativos em `recolha/` e `e2e/`.
- Créditos da Firecrawl: dizer ao utilizador quantos se gastam em cada tarefa que os usa.

## Review Focus

1. **Hora de verão:** nos dias de mudança de hora (29/03/2026 e 25/10/2026), o ciclo começa às 03:00 de Lisboa e não uma hora antes nem depois. → Teste na Tarefa 2.
2. **Ligação que passa a mostrar outro produto:** se o EAN da página deixar de coincidir com o da variante, o preço nunca aparece como atualizado nem entra no melhor preço. → Teste na Tarefa 4.
3. **Oferta removida do `ofertas.json` entre a sincronização e a publicação:** os ficheiros publicados continuam a passar em `dados:validar`. → Teste na Tarefa 9.
4. **Dados guardados no aparelho, abertos dias depois sem rede:** o estado é calculado com a hora atual e passa a «Desatualizado». Nunca aparece «Atualizado» com dados velhos. → Teste na Tarefa 5.
5. **Preços em texto** («69,30», «1.234,56», «69.3»), preço em falta num tamanho esgotado e preço zero: o resultado é o valor certo ou um erro de leitura, nunca um valor errado. → Teste na Tarefa 3.

---

### Task 1: Contrato de dados dos preços (catálogo v2)

**Files:**
- Modify: `core/dados/esquemas.ts`, `core/dados/esquemas.test.ts`, `core/dados/ean.ts`, `core/dados/ean.test.ts`, `core/dados/integridade.ts`, `core/dados/integridade.test.ts`, `core/dados/catalogo.ts`, `core/dados/catalogo.test.ts`, `scripts/lib/ler-dados.ts`, `scripts/lib/ler-dados.test.ts`, `app/src/testes/catalogo.ts`
- Create: `dados/precos/recolha.json` (`{ "lojas": [] }`), `dados/precos/historico/.gitkeep`, `dados/execucoes/.gitkeep`, `dados/descoberta/candidatos.json` (`[]`), `dados/descoberta/resultado.json` (`[]`)

**Interfaces:**
- Produces (em `core/dados/esquemas.ts`):
  - `VarianteEsquema` passa a ter `eanFonte?: Fonte`. Uma variante com `ean` tem de ter `eanFonte`, e vice-versa.
  - `EstadoOfertaEsquema` passa a ter `eanLido?: string` (EAN válido) e `codigoHttp?: number` (inteiro entre 100 e 599).
  - `EpisodioEsquema = { ofertaId, desde: DataHora, precoCentimos?: Centimos, disponibilidade }`, `type Episodio`.
  - `EstadoRecolhaEsquema = { publicadoEm?: DataHora, cicloIniciadoEm?: DataHora, cicloTerminadoEm?: DataHora, lojas: Array<{ lojaId, estado: 'ativa'|'pausada'|'revisao'|'manual', pausadaAte?: DataHora, ok: int≥0, erros: int≥0, bloqueios: int≥0, ultimoErro?: Texto }> }`, `type EstadoRecolha`.
  - `ExecucaoEsquema = { cicloIniciadoEm: DataHora, publicadoEm: DataHora, paginas: int≥0, lojas: Array<{ lojaId, ok, erros, bloqueios }> }`, `type Execucao`.
  - `OfertaLidaEsquema = { nome?, volumeMl?, formato, concentracao?, ean?, sku?, url?, precoCentimos?, disponibilidade, daLigacao: boolean }`, `type OfertaLida`.
  - `CandidatoEsquema = { perfumeId, lojaId, url }`, `type Candidato`.
  - `ResultadoDescobertaEsquema = { url, lojaId, perfumeId, verificadoEm: DataHora, estado: 'ok'|'erro_http'|'bloqueado'|'erro_leitura'|'robots', ofertas: OfertaLida[] }`, `type ResultadoDescoberta`.
  - `FICHEIROS` passa a incluir `recolha: 'precos/recolha.json'`, `candidatos: 'descoberta/candidatos.json'`, `resultadosDescoberta: 'descoberta/resultado.json'`. Constantes novas: `PASTA_HISTORICO = 'precos/historico'` (ficheiros `AAAA.jsonl`) e `PASTA_EXECUCOES = 'execucoes'` (ficheiros `AAAA-MM.jsonl`).
  - `DadosFonte` passa a ter `historico: Episodio[]`, `execucoes: Execucao[]`, `recolha: EstadoRecolha`, `candidatos`, `resultadosDescoberta`.
  - `VERSAO_CATALOGO = 2`. `CatalogoPublicadoEsquema` passa a ter `historicoPrecos: Episodio[]` e `recolha: EstadoRecolha`.
- Produces (em `core/dados/ean.ts`): `normalizarGtin(codigo: string): string | undefined`. Tira tudo o que não é algarismo. Converte 12 algarismos em 13 (acrescenta um 0 à esquerda) e 14 algarismos começados por 0 em 13. Devolve `undefined` se o resultado não passar em `eanValido`.
- Produces: `construirCatalogo(d, agora)` passa a incluir:
  - `historicoPrecos`: só ofertas publicadas e só episódios com `desde` nos 400 dias anteriores a `agora`, ordenados por `ofertaId` e depois por `desde`;
  - `recolha`, tal como está em `d.recolha`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// core/dados/ean.test.ts
it('normaliza GTIN-12, GTIN-14 e EAN com zero à esquerda', () => {
  expect(normalizarGtin('0088300107681')).toBe('0088300107681') // Primor, 13 algarismos
  expect(normalizarGtin('088300107681')).toBe('0088300107681')
  expect(normalizarGtin('00088300107681')).toBe('0088300107681')
  expect(normalizarGtin(' 3348901608053 ')).toBe('3348901608053')
  expect(normalizarGtin('3348901608054')).toBeUndefined() // dígito de controlo errado
  expect(normalizarGtin('abc')).toBeUndefined()
})
// core/dados/esquemas.test.ts
it('exige a fonte do EAN quando a variante tem EAN', () => { /* variante com ean e sem eanFonte → falha com caminho 'eanFonte' */ })
it('aceita episódio esgotado sem preço', () => { /* { ofertaId, desde, disponibilidade: 'esgotado' } → sucesso */ })
it('recusa catálogo publicado da versão 1', () => { /* versao: 1 → falha */ })
// scripts/lib/ler-dados.test.ts
it('lê o histórico em JSONL e indica a linha com erro', async () => {
  // precos/historico/2026.jsonl com 2 linhas válidas e uma 3.ª com precoCentimos: -5
  // → problemas[0] = { ficheiro: 'precos/historico/2026.jsonl', mensagem: começa por 'linha 3: precoCentimos: ' }
})
it('aceita pastas de histórico e execuções vazias', async () => { /* só .gitkeep → historico: [], execucoes: [] */ })
// core/dados/catalogo.test.ts
it('publica só o histórico das ofertas publicadas e dos últimos 400 dias', () => { /* episódio de oferta inexistente e episódio com 401 dias ficam de fora */ })
// core/dados/integridade.test.ts
it('assinala candidato com perfume ou loja inexistente', () => { /* mensagens 'candidato …: perfume «x» não existe' e '…: loja «y» não existe' */ })
```

- [ ] **Step 2: Correr e ver falhar.** Run: `npx vitest run core/dados scripts/lib`. Expected: FAIL nos testes novos (`normalizarGtin is not a function`, esquemas em falta).

- [ ] **Step 3: Implementar os esquemas, `normalizarGtin`, a leitura de JSONL em `lerDados`, a integridade dos candidatos e `construirCatalogo`.**
  - JSONL: cada linha não vazia é validada. O erro diz `linha N: campo: mensagem`.
  - O histórico e as execuções **não** são verificados contra `ofertas.json`, porque ficheiros de anos anteriores podem referir ofertas que entretanto saíram. Fica um comentário em `integridade.ts` a explicar.
  - Atualizar `criarVazios` no teste de `ler-dados` e os catálogos de exemplo (`app/src/testes/catalogo.ts`, `core/catalogo/testes/exemplo.ts`) com os campos novos.

- [ ] **Step 4: Correr e ver passar.** Run: `npm test && npm run tipos && npm run dados:validar`. Expected: tudo PASS e «✓ Dados válidos (55 perfumes)».

- [ ] **Step 5: Commit.** `git commit -m "Contrato de dados dos preços: histórico, estado da recolha, descoberta; catálogo v2"`

---

### Task 2: Base da leitura de páginas

**Files:**
- Create: `core/precos/horario.ts`, `core/precos/robots.ts`, `core/precos/leitura.ts`, `core/precos/texto.ts` e os respetivos `*.test.ts`. Create também `core/precos/testes/robots/{sephora,perfumes-companhia,el-corte-ingles,wells}.txt`, cópias dos robots.txt lidos a 15/12/2026, com o URL na primeira linha de comentário.

**Interfaces:**
- Produces:
  - `inicioDoCiclo(agora: Date): Date`: o instante mais recente, não posterior a `agora`, em que eram 03:00 em `Europe/Lisbon`. Calculado com `Intl.DateTimeFormat`, sem tabelas de fusos.
  - `ofertaDevida(e: { ultimaTentativaEm?: string; proximaTentativaEm?: string } | undefined, agora: Date, pedidoManualEm?: string): boolean`. É verdadeiro quando se verifica pelo menos uma destas condições:
    - não há tentativa;
    - a última tentativa foi antes de `inicioDoCiclo(agora)`;
    - `proximaTentativaEm <= agora`;
    - há um pedido manual posterior à última tentativa.
  - `robotsPermite(robots: string, url: string, agente = 'PerfumeAdvisor'): boolean`: usa o grupo com o agente pelo nome, ou senão `*`. Aceita `*` e `$`. A regra mais longa ganha e `Allow` ganha nos empates. Compara caminhos descodificados (`%C2%B0` ↔ `°`). Um texto vazio permite tudo.
  - `lerCorpoAte(corpo: ReadableStream<Uint8Array>, completo: (texto: string, desde: number) => boolean, limiteBytes = 2_000_000): Promise<{ texto: string; bytes: number; completo: boolean; truncado: boolean }>`:
    - descodifica UTF-8 em fluxo;
    - chama `completo` depois de cada pedaço, com `desde` igual ao início desse pedaço;
    - quando `completo` dá verdadeiro ou se chega ao limite, cancela o resto do corpo.
  - `pareceDesafio(texto: string): boolean`: reconhece páginas anti-robô. Marcadores, sem distinguir maiúsculas: `captcha`, `cf-chl`, `just a moment`, `access denied`, `datadome`, `px-captcha`, `perimeterx`, `are you a robot`.
  - `blocosJsonLd(texto: string): unknown[]`: todos os `<script type="application/ld+json">` que são JSON válido. Os inválidos são ignorados.
  - `concentracaoNoTexto(t: string): Concentracao | undefined`, `formatoNoTexto(t: string): Formato` e `volumeNoTexto(t: string): number | undefined`. Só aceitam ml e ignoram fl. oz. Ver os testes.
  - `centimosDe(valor: unknown): number | undefined`. Aceita número ou texto (`69.3`, `69,30`, `1.234,56`, `1,234.56`, `69,30 €`). Devolve `undefined` se o valor não for positivo ou não for possível de ler.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// horario.test.ts
it('03:00 de Lisboa no inverno é 03:00 UTC e no verão 02:00 UTC', () => {
  expect(inicioDoCiclo(new Date('2026-12-15T12:00:00Z')).toISOString()).toBe('2026-12-15T03:00:00.000Z')
  expect(inicioDoCiclo(new Date('2026-07-01T01:30:00Z')).toISOString()).toBe('2026-06-30T02:00:00.000Z')
})
it('dias de mudança de hora', () => {
  expect(inicioDoCiclo(new Date('2026-03-29T12:00:00Z')).toISOString()).toBe('2026-03-29T02:00:00.000Z')
  expect(inicioDoCiclo(new Date('2026-10-25T12:00:00Z')).toISOString()).toBe('2026-10-25T03:00:00.000Z')
})
it('oferta tentada antes das 03:00 de hoje fica devida; depois disso não', () => {
  const agora = new Date('2026-12-15T05:00:00Z')
  expect(ofertaDevida({ ultimaTentativaEm: '2026-12-15T02:59:00Z' }, agora)).toBe(true)
  expect(ofertaDevida({ ultimaTentativaEm: '2026-12-15T03:01:00Z' }, agora)).toBe(false)
  expect(ofertaDevida({ ultimaTentativaEm: '2026-12-15T03:01:00Z' }, agora, '2026-12-15T04:00:00Z')).toBe(true)
  expect(ofertaDevida({ ultimaTentativaEm: '2026-12-15T03:01:00Z', proximaTentativaEm: '2026-12-15T04:59:00Z' }, agora)).toBe(true)
})
// robots.test.ts (com os ficheiros reais)
it('Perfumes & Companhia: produto permitido, pesquisa proibida', () => { /* /pt/dior-sauvage-eau-de-parfum/407225.html → true; /pt/pesquisa/?q=dior → false */ })
it('Sephora: a página do N°5 proibida, mesmo codificada', () => { /* https://www.sephora.pt/p/n%C2%B05---eau-de-parfum-P96315.html → false; outra /p/… → true */ })
it('El Corte Inglés proíbe /api; Wells proíbe a pesquisa', () => { /* … */ })
it('robots vazio permite tudo', () => { expect(robotsPermite('', 'https://x.pt/a')).toBe(true) })
// leitura.test.ts
it('para de ler quando a página já tem o que é preciso e cancela o resto', async () => { /* corpo de 3 pedaços; completo verdadeiro no 2.º → completo: true, bytes = soma dos 2 primeiros, 3.º nunca lido */ })
it('para nos 2 MB e marca truncado', async () => { /* … */ })
it('reconhece uma página de desafio', () => { expect(pareceDesafio('<title>Just a moment...</title>')).toBe(true) })
// texto.test.ts
it('lê concentração, formato e volume', () => {
  expect(concentracaoNoTexto('CK One Unisex Eau de Toilette')).toBe('eau_de_toilette')
  expect(concentracaoNoTexto('Sauvage Parfum 100 ml')).toBe('parfum')
  expect(concentracaoNoTexto('Sauvage Eau de Parfum')).toBe('eau_de_parfum')
  expect(concentracaoNoTexto('Baccarat Rouge 540 Extrait de Parfum')).toBe('extrait_de_parfum')
  expect(formatoNoTexto('Un Jardin sur le Nil 200 ml Recarga')).toBe('recarga')
  expect(formatoNoTexto('Coffret Sauvage EDT 100 ml + gel')).toBe('coffret')
  expect(volumeNoTexto('CK One Unisex Eau de Toilette - 100ML')).toBe(100)
  expect(volumeNoTexto('3.4 fl oz')).toBeUndefined()
})
it('lê preços em texto ou número', () => {
  expect(centimosDe(69.3)).toBe(6930)
  expect(centimosDe('69,30 €')).toBe(6930)
  expect(centimosDe('1.234,56')).toBe(123456)
  expect(centimosDe('1,234.56')).toBe(123456)
  expect(centimosDe(0)).toBeUndefined()
  expect(centimosDe('grátis')).toBeUndefined()
})
```

- [ ] **Step 2: Correr e ver falhar.** Run: `npx vitest run core/precos`. Expected: FAIL (módulos em falta).
- [ ] **Step 3: Implementar os quatro módulos com as assinaturas acima.** `Concentracao` e `Formato` vêm de `Perfume['concentracao']` e `Variante['formato']`, importados só como tipos.
- [ ] **Step 4: Correr e ver passar.** Run: `npx vitest run core/precos && npm run tipos`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Preços: horário do ciclo, robots.txt, leitura em fluxo e interpretação de texto"`

---

### Task 3: Leitores das lojas da 1.ª vaga

**Files:**
- Create: `core/precos/tipos.ts`, `core/precos/lojas/{primor,notino,perfumes-companhia,douglas,index}.ts`, `core/precos/lojas/lojas.test.ts`, `core/precos/testes/paginas/*.html`

**Interfaces:**
- Produces (`core/precos/tipos.ts`). `OfertaLida` é o tipo da Tarefa 1, reexportado com `import type` (sem Zod em tempo de execução). O `ean` já vem normalizado, o `url` é absoluto e `daLigacao` indica o tamanho da ligação pedida.

```ts
export type { OfertaLida } from '../dados/esquemas'
export interface LeitorLoja {
  lojaId: string
  completo(texto: string, desde: number): boolean
  ler(texto: string, url: string): OfertaLida[] | undefined // undefined = sem os dados esperados
}
```
- Produces: `LEITORES: Record<string, LeitorLoja>` em `core/precos/lojas/index.ts`, com as chaves `primor`, `notino`, `perfumes-companhia` e `douglas`, iguais aos `id` de `dados/lojas.json`.
- Regras de cada loja (das amostras de 15/12; a da Douglas é obtida nesta tarefa):
  - **primor:** precisa do bloco `Product` e do bloco `gs1:Product`.
    - `offers[].sku` liga-se a `gs1:hasVariant[]` pelo `@id`, que termina em `#variant-<sku>`.
    - O volume vem de `gs1:netContent.gs1:value` quando `unitCode` é `MLT`. O EAN vem de `gs1:gtin`. O nome vem de `gs1:productName`.
    - `daLigacao` é verdadeiro para todos os tamanhos (página única).
  - **notino:** bloco `Product`.
    - Cada `offers[]` dá o nome (com o volume e «Recarga»), o `sku`, o preço, a disponibilidade e o `url` (relativo, a tornar absoluto).
    - O `gtin13` do produto pertence só à oferta com `sku === Product.sku`, que é a `daLigacao`.
    - O formato «recarregavel» é herdado quando o nome do produto ou a `category` diz «recarregável» e a oferta não é «Recarga».
  - **perfumes-companhia:** bloco `Product` dentro de `@graph`, com uma só oferta. Traz `gtin13`, preço e disponibilidade, mas não traz volume (fica `undefined`) e tem `daLigacao: true`.
  - **douglas:** obter uma página de produto (Sauvage EDT, `https://www.douglas.pt/p/dior-sauvage-eau-de-toilette-876970`) com a Firecrawl (`formats: ["rawHtml"]`, cerca de 1 crédito). Escrever o leitor a partir do que a página tem: JSON-LD, microdados `itemprop` ou Open Graph, por esta ordem.
- `completo(texto, desde)` procura a partir de `desde - 64`, nunca do início, para não repetir trabalho. Na Primor, só dá verdadeiro depois de fechados os dois blocos.
- `availability` que termine em `InStock` → `disponivel`; em `OutOfStock` ou `SoldOut` → `esgotado`; qualquer outro valor → `desconhecido`.
- `priceCurrency` diferente de `EUR` → essa oferta fica sem preço.

- [ ] **Step 1: Guardar as amostras reduzidas** em `core/precos/testes/paginas/`:
  - `primor-ck-one.html`, `notino-jardin-sur-le-nil.html`, `perfumes-companhia-sauvage-edp.html` e `douglas-sauvage-edt.html`;
  - copiar só os `<script type="application/ld+json">` e as `<meta>` de preço, com um comentário inicial com o URL e a data;
  - as três primeiras vêm de `/tmp/claude-0/s/567832534629/scratchpad/f3dl/h-*.txt`; se a pasta já não existir, voltar a obtê-las com a Firecrawl (cerca de 3 créditos);
  - acrescentar `primor-ck-one-completa.html`: a amostra da Primor com 600 KB de HTML de enchimento antes e depois dos blocos, para o teste de `completo`.
- [ ] **Step 2: Escrever os testes que falham**

```ts
it('Primor: três tamanhos com preço, volume, EAN e disponibilidade', () => {
  const r = LEITORES.primor.ler(amostra('primor-ck-one.html'), URL_PRIMOR)!
  expect(r.find((o) => o.volumeMl === 100)).toMatchObject({ precoCentimos: 2019, ean: '0088300607402', disponibilidade: 'disponivel', formato: 'normal' })
  expect(r.find((o) => o.volumeMl === 50)).toMatchObject({ ean: '0088300107681', disponibilidade: 'esgotado' })
})
it('Notino: o EAN só fica no tamanho da ligação; a recarga é recarga', () => {
  const r = LEITORES.notino.ler(amostra('notino-jardin-sur-le-nil.html'), URL_NOTINO)!
  expect(r.find((o) => o.daLigacao)).toMatchObject({ volumeMl: 100, ean: '3346138900087', precoCentimos: 11900, formato: 'recarregavel' })
  expect(r.find((o) => o.volumeMl === 200)).toMatchObject({ formato: 'recarga', ean: undefined })
  expect(r.every((o) => o.url?.startsWith('https://www.notino.pt/'))).toBe(true)
})
it('Perfumes & Companhia: uma oferta com EAN e sem volume', () => {
  expect(LEITORES['perfumes-companhia'].ler(amostra('perfumes-companhia-sauvage-edp.html'), URL_PEC)).toEqual([
    expect.objectContaining({ ean: '3348901608053', precoCentimos: 6930, volumeMl: undefined, daLigacao: true }),
  ])
})
it('Douglas: preço e EAN da amostra', () => { /* valores lidos da amostra obtida no Step 1 */ })
it('páginas sem dados dão undefined', () => { for (const l of Object.values(LEITORES)) expect(l.ler('<html></html>', 'https://x')).toBeUndefined() })
it('preço zero ou ilegível num tamanho disponível não passa como preço', () => { /* amostra Primor com price: 0 → esse tamanho sem precoCentimos */ })
it('completo() para logo a seguir aos blocos da Primor', async () => {
  // lerCorpoAte sobre primor-ck-one-completa.html em pedaços de 16 KB → completo: true e bytes < 60 % do total
})
```

- [ ] **Step 3: Correr e ver falhar.** Run: `npx vitest run core/precos/lojas`. Expected: FAIL.
- [ ] **Step 4: Implementar os quatro leitores e `LEITORES`.** Usar `blocosJsonLd`, `centimosDe`, `normalizarGtin`, `volumeNoTexto`, `formatoNoTexto` e `concentracaoNoTexto` da Tarefa 2.
- [ ] **Step 5: Correr e ver passar.** Run: `npx vitest run core/precos && npm run tipos`. Expected: PASS.
- [ ] **Step 6: Commit.** `git commit -m "Preços: leitores da Primor, Notino, Perfumes & Companhia e Douglas"`. Na mensagem para o utilizador, indicar os créditos gastos.

---

### Task 4: Confirmação da variante e registo de cada tentativa

**Files:**
- Create: `core/precos/confirmar.ts`, `core/precos/tentativa.ts` e os respetivos `*.test.ts`

**Interfaces:**
- Consumes: `OfertaLida` (Tarefa 3), `EstadoOferta` e `Episodio` (Tarefa 1).
- Produces:

```ts
export interface VarianteAlvo { id: string; volumeMl: number; formato: Formato; ean?: string; concentracao: Concentracao }
export type Confirmacao = { ok: true; oferta: OfertaLida } | { ok: false; motivo: string }
export function confirmarVariante(alvo: VarianteAlvo, lidas: OfertaLida[]): Confirmacao

export interface EstadoInterno extends EstadoOferta {
  quarentenaCentimos?: number; falhasTemporarias: number; proximaTentativaEm?: string
}
export type Avaliacao =
  | { tipo: 'ok'; precoCentimos?: number; disponibilidade: OfertaLida['disponibilidade']; eanLido?: string }
  | { tipo: 'falha'; estado: 'erro_http' | 'bloqueado' | 'erro_leitura' | 'variante_nao_confirmada'; mensagem: string; codigoHttp?: number; temporaria: boolean }
export function registarTentativa(
  anterior: EstadoInterno | undefined, ofertaId: string, avaliacao: Avaliacao,
  ctx: { agora: Date; volumeMl: number; precosPorMlOutrasLojas: number[] },
): { estado: EstadoInterno; episodio?: Episodio }
```

**Regras de `confirmarVariante`:**
- Com `alvo.ean`: escolhe a lida com o mesmo EAN.
  - Se a lida escolhida tiver formato diferente, ou uma concentração diferente da do alvo → `ok: false`.
  - Se nenhuma lida tiver esse EAN → `ok: false`, com o motivo «EAN diferente: <lido>» quando a lida `daLigacao` tem outro EAN, ou «a página não indica o EAN» quando não tem nenhum.
- Sem `alvo.ean`: candidatas com o mesmo formato, volume igual (< 0,5 ml) e concentração igual ou em falta.
  - Se houver uma só → `ok`.
  - Se houver várias → a `daLigacao`, se for só uma.
  - Senão → `ok: false`, com «tamanho não encontrado» ou «vários produtos possíveis».

**Regras de `registarTentativa`:**
- `ultimaTentativaEm` é sempre `agora`.
- Uma falha nunca altera `precoCentimos` nem `ultimaVerificacaoOkEm`.
- Falha temporária (5xx ou tempo esgotado): soma 1 a `falhasTemporarias`. Enquanto o valor for ≤ 2, marca `proximaTentativaEm = agora + 15 min`; acima disso, não marca.
- `ok` com `disponivel` e sem preço → passa a `erro_leitura`. Preço fora do intervalo 100–200 000 → `erro_leitura`.
- Anomalia (limites em Global Constraints): `ultimoEstado = 'anomalia'` e `quarentenaCentimos = preço`, mantendo o preço anterior. Se `quarentenaCentimos` já for igual a esse preço, o preço é aceite.
- Num `ok` aceite:
  - `falhasTemporarias = 0`;
  - limpa `quarentenaCentimos`, `ultimoErro` e `codigoHttp`;
  - `precoAnteriorCentimos` recebe o preço válido anterior só quando o preço muda.
- Há episódio novo quando o preço ou a disponibilidade diferem do último estado válido, ou quando ainda não havia nenhum. `desde` é `agora`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('EAN igual confirma; EAN diferente na ligação nunca confirma', () => {
  const alvo = { id: 'v', volumeMl: 100, formato: 'normal', ean: '3346138900087', concentracao: 'eau_de_toilette' } as const
  expect(confirmarVariante(alvo, [lida({ ean: '3346138900087', volumeMl: 100, daLigacao: true })]).ok).toBe(true)
  expect(confirmarVariante(alvo, [lida({ ean: '3346130416982', volumeMl: 100, daLigacao: true })]))
    .toEqual({ ok: false, motivo: 'EAN diferente: 3346130416982' })
})
it('sem EAN no catálogo: volume e formato decidem; coffret nunca passa por normal', () => { /* … */ })
it('concentração diferente no nome recusa mesmo com volume igual', () => { /* EDT vs alvo EDP → ok false */ })
it('primeira observação cria episódio; preço igual não cria', () => { /* … */ })
it('falha mantém o último preço válido e a data da última verificação boa', () => { /* … */ })
it('preço 60 % abaixo fica em quarentena; o mesmo preço no ciclo seguinte é aceite', () => {
  // anterior 10000 → 4000: ultimoEstado 'anomalia', precoCentimos 10000, quarentenaCentimos 4000
  // de novo 4000 → ultimoEstado 'ok', precoCentimos 4000, precoAnteriorCentimos 10000, episódio novo
})
it('preço por ml abaixo de metade da mediana das outras lojas fica em quarentena', () => { /* … */ })
it('5xx: duas novas tentativas espaçadas de 15 min, depois espera pelo ciclo seguinte', () => { /* … */ })
it('esgotado sem preço é aceite e cria episódio de esgotado', () => { /* … */ })
it('ligação que passa a mostrar outro produto: variante_nao_confirmada, preço não muda', () => {
  // Review Focus 2: anterior ok 6930; avaliação falha variante_nao_confirmada → precoCentimos 6930, ultimoEstado 'variante_nao_confirmada'
})
```

- [ ] **Step 2: Correr e ver falhar.** Run: `npx vitest run core/precos`. Expected: FAIL.
- [ ] **Step 3: Implementar `confirmarVariante` e `registarTentativa`.** A mediana do preço por ml é calculada só se houver pelo menos 2 outras lojas; com menos, essa regra não se aplica.
- [ ] **Step 4: Correr e ver passar.** Run: `npx vitest run core/precos && npm run tipos`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Preços: confirmação da variante, quarentena e episódios de histórico"`

---

### Task 5: Estados visíveis, melhor preço, descidas e histórico (lógica da app)

**Files:**
- Create: `core/precos/vista.ts`, `core/precos/vista.test.ts`, `core/precos/testes/exemplo.ts`
- Modify: `core/formatacao.ts`, `core/formatacao.test.ts`

**Interfaces:**
- Produces (`core/precos/vista.ts`):

```ts
export type EstadoVisivel = 'atualizado' | 'desatualizado' | 'indisponivel' | 'erro' | 'nao_verificada' | 'manual' | 'sem_dados'
export interface LinhaPreco {
  oferta: Oferta; loja: Loja; estado: EstadoVisivel
  precoCentimos?: number; precoPorMlCentimos?: number; data?: string; motivo?: string; conta: boolean
}
export interface PrecosVariante { variante: Variante; linhas: LinhaPreco[]; melhor?: LinhaPreco }
export function linhaDePreco(oferta: Oferta, loja: Loja, volumeMl: number, e: EstadoOferta | undefined, manual: PrecoManual | undefined, agora: Date): LinhaPreco
export function precosDoPerfume(c: CatalogoPublicado, perfumeId: string, agora: Date): PrecosVariante[]
export function descidas(c: CatalogoPublicado, agora: Date, limite: number): Array<{ perfume: Perfume; variante: Variante; linha: LinhaPreco; anteriorCentimos: number; percentagem: number }>
export function historicoDaVariante(c: CatalogoPublicado, varianteId: string, agora: Date): { mudancas: Episodio[]; minimo90Dias?: Episodio & { precoCentimos: number } }
export function precosParados(c: CatalogoPublicado, agora: Date): { desde?: string } | undefined
```
- Produces (`core/formatacao.ts`): `formatarPreco(centimos: number): string` («69,30 €», com espaço inquebrável antes do €) e `formatarPrecoMl(centimosPorMl: number): string` («0,69 €/ml»).
- Produces (`core/precos/testes/exemplo.ts`): `catalogoComPrecos(agora: Date): CatalogoPublicado`. Construído sobre `catalogoExemplo()`, com 4 lojas e ofertas que cobrem todos os estados, quarentena, uma descida e histórico. Só para testes e E2E.

**Regras de `linhaDePreco`:**
1. Usa o preço manual quando existe e é mais recente do que `ultimaVerificacaoOkEm`, ou quando não há verificação boa.
   - Até 7 dias: `manual` (ou `indisponivel`, se esgotado).
   - Depois: `desatualizado`.
2. Loja `pagina_produto` sem `termos`, oferta sem `confirmadaPor`, ou `ultimoEstado === 'variante_nao_confirmada'` → `nao_verificada`, sem preço.
3. `ultimoEstado` igual a `erro_http`, `bloqueado`, `erro_leitura` ou `anomalia` → `erro`. Mostra o último preço válido, `data = ultimaVerificacaoOkEm` e o `motivo` correspondente:
   - `bloqueado` → «a loja recusou o pedido»;
   - `erro_http` com `codigoHttp` 404 ou 410 → «a página deixou de existir»;
   - outros `erro_http` → «a página não respondeu»;
   - `erro_leitura` → «não foi possível ler o preço»;
   - `anomalia` → «preço invulgar, a confirmar».
4. `ok`:
   - há mais de 1,5 × `loja.intervaloHoras` horas desde `ultimaVerificacaoOkEm` → `desatualizado`;
   - senão, esgotado → `indisponivel`;
   - senão → `atualizado`.
5. Sem estado e sem preço manual → `sem_dados`.

`conta` só é verdadeiro com estado `atualizado`, `confirmadaPor` definido e `precoCentimos` presente.

O melhor preço é o menor `precoCentimos` entre as linhas que contam. Em empate, ganha a verificação mais recente e, depois, o `oferta.id` por ordem alfabética.

`precosParados` só se aplica quando há pelo menos uma oferta:
- sem `recolha.publicadoEm` → `{}`;
- `publicadoEm` com mais de 36 h → `{ desde: publicadoEm }`;
- caso contrário → `undefined`.

`descidas`:
- só linhas que contam e com `precoAnteriorCentimos > precoCentimos`;
- ordenadas pela maior percentagem;
- uma entrada por variante: a do melhor preço.

- [ ] **Step 1: Escrever os testes que falham**

```ts
it('cada estado da tabela da secção 6.6', () => { /* uma expectativa por estado, com catalogoComPrecos */ })
it('dados velhos abertos sem rede passam a Desatualizado', () => {
  // Review Focus 4: mesma linha, agora + 40 h → 'desatualizado', conta false
})
it('fronteira das 36 h e dos 7 dias', () => { /* 35h59 → atualizado; 36h01 → desatualizado; manual 6d23h → manual; 7d01h → desatualizado */ })
it('o melhor preço ignora esgotados, erros, quarentena, não confirmadas e manuais', () => { /* … */ })
it('nunca compara tamanhos diferentes', () => { /* 50 ml mais barato não é melhor preço de 100 ml */ })
it('descidas: maior percentagem primeiro, no máximo `limite`', () => { /* … */ })
it('histórico: mudanças por ordem e mínimo dos últimos 90 dias', () => { /* … */ })
it('formata preços', () => { expect(formatarPreco(6930)).toBe('69,30 €'); expect(formatarPrecoMl(69.3)).toBe('0,69 €/ml') })
```

- [ ] **Step 2: Correr e ver falhar.** Run: `npx vitest run core/precos core/formatacao.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr e ver passar.** Run: `npm test && npm run tipos`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Preços: estados visíveis, melhor preço, descidas e histórico"`

---

### Task 6: Ficha — secção Preços

**Files:**
- Create: `app/src/componentes/PrecosPerfume.tsx`, `app/src/componentes/PrecosPerfume.test.tsx`
- Modify: `app/src/ecras/Ficha.tsx`, `app/src/ecras/Ficha.test.tsx`

**Interfaces:**
- Consumes: `precosDoPerfume`, `historicoDaVariante`, `formatarPreco`, `formatarPrecoMl` (Tarefa 5); `formatarData` e `formatarDataHora` (existentes); `ROTULO_CONCENTRACAO` e `ROTULO_FORMATO` (existentes).
- Produces: `<PrecosPerfume catalogo={c} perfume={p} agora={new Date()} />`. Mostra uma tabela por variante:
  - cabeçalho com concentração, volume e formato (se não for `normal`), e «Melhor preço X · Y» quando há melhor preço;
  - uma linha por loja: nome, preço, preço por ml, estado e ligação «Ver na loja» (`target="_blank" rel="noopener noreferrer"`);
  - `<details>` «Histórico» com as mudanças e o mínimo de 90 dias.
- Texto do estado, exatamente:
  - Atualizado: «Atualizado · {formatarDataHora}»;
  - Desatualizado: «Desatualizado · verificado a {formatarData}»;
  - Indisponível: «Esgotado · {formatarDataHora}»;
  - Erro: «Erro na consulta · último preço a {formatarData}», seguido do motivo;
  - Fonte não verificada: «Fonte não verificada»;
  - Manual: «Inserido manualmente a {formatarData}»;
  - Sem dados: «Ainda não verificado».
- Preços desatualizados e de erro aparecem esbatidos (`text-texto-suave`). Sem ofertas para o perfume, mantém-se «Ainda não há preços para este perfume.».

- [ ] **Step 1: Escrever os testes que falham** (Testing Library, com `catalogoComPrecos`):
  - um teste por estado (texto exato);
  - «Melhor preço» só no tamanho com ofertas que contam;
  - ligação com `rel` seguro;
  - histórico aberto mostra as mudanças;
  - perfume sem ofertas mostra a frase antiga.
- [ ] **Step 2: Correr e ver falhar.** Run: `npx vitest run app/src/componentes/PrecosPerfume.test.tsx app/src/ecras/Ficha.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implementar e ligar na secção `ficha-precos` da `Ficha.tsx`.**
- [ ] **Step 4: Correr e ver passar.** Run: `npm test && npm run tipos`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Ficha: preços por tamanho com estado, melhor preço e histórico"`

---

### Task 7: Comparar, descidas no Início, aviso de preços parados e E2E

**Files:**
- Create: `app/src/componentes/AvisoPrecosParados.tsx`, `app/src/componentes/AvisoPrecosParados.test.tsx`, `app/src/ecras/Comparar.test.tsx`, `e2e/precos.spec.ts`
- Modify: `app/src/ecras/Comparar.tsx`, `app/src/ecras/Inicio.tsx`, `app/src/ecras/Inicio.test.tsx`, `app/src/ecras/Ficha.tsx`

**Interfaces:**
- Consumes: `precosDoPerfume`, `descidas`, `precosParados` (Tarefa 5).
- **Comparar:**
  - lista dos perfumes com pelo menos um tamanho com melhor preço; por tamanho: marca e nome, concentração e volume, melhor preço, loja, preço por ml e variação («−12 %» desde o preço anterior, quando existe);
  - ordenação no endereço `?ordem=descida|preco_ml|nome`, com `descida` por defeito e valores desconhecidos ignorados;
  - sem nenhum, mantém-se o `EstadoVazio` atual.
- **Início:** cartão «Descidas de preço» com `descidas(c, agora, 3)`, ligado a cada ficha. Não aparece se não houver descidas.
- **`AvisoPrecosParados`:**
  - com `{ desde }` → «Os preços não são atualizados desde {formatarDataHora(desde)}.»;
  - com `{}` → «Os preços ainda não foram atualizados.»;
  - aparece no Início, em Comparar e na ficha.

- [ ] **Step 1: Escrever os testes que falham:**
  - Comparar ordena por cada `ordem` e ignora `ordem=xyz`;
  - o Início mostra no máximo 3 descidas e esconde o cartão sem descidas;
  - o aviso aparece com 37 h e não com 35 h.
- [ ] **Step 2: Escrever `e2e/precos.spec.ts`**, com `page.route('**/dados/catalogo.json')` a servir `catalogoComPrecos(new Date())`, como em `e2e/explorar.spec.ts`:
  - a ficha mostra «Atualizado ·» e «Erro na consulta ·»;
  - Comparar abre e mostra o melhor preço;
  - no iPhone, não há deslocamento horizontal na tabela de preços.
- [ ] **Step 3: Correr e ver falhar.** Run: `npx vitest run app/src && npm run e2e -- --trace off e2e/precos.spec.ts`. Expected: FAIL.
- [ ] **Step 4: Implementar.**
- [ ] **Step 5: Correr e ver passar.** Run: `npm test && npm run tipos && npm run e2e -- --trace off`. Expected: PASS (com os 2 testes saltados que já existem).
- [ ] **Step 6: Commit.** `git commit -m "Comparar, descidas no Início e aviso de preços parados"`

---

### Task 8: Serviço — base de dados, GitHub e pedido de página

**Files:**
- Create:
  - `recolha/package.json` (`private`, `devDependencies: { wrangler: "^4.173.1" }`, scripts `deploy: wrangler deploy`), `recolha/tsconfig.json` (types `@cloudflare/workers-types`, include `src` e `../core`) e `recolha/wrangler.jsonc`;
  - `recolha/src/ambiente.ts`, `recolha/src/armazem.ts`, `recolha/src/armazem-d1.ts`, `recolha/src/github.ts` e `recolha/src/pedido.ts`;
  - `recolha/src/testes/d1-sqlite.ts` e `recolha/src/{armazem,github,pedido}.test.ts`.
- Modify: `package.json` (devDependency `@cloudflare/workers-types: "^5.20261214.1"`; `"tipos": "tsc --noEmit && tsc --noEmit -p recolha"`), `vitest.config.ts` (incluir `recolha/src/**/*.test.ts`), `tsconfig.json` (excluir `recolha`).

**Interfaces:**
- `wrangler.jsonc`:
  - `name: "perfume-advisor-recolha"`, `main: "src/index.ts"`, `compatibility_date` igual ao dia da implementação;
  - `triggers.crons: ["* * * * *"]`;
  - `d1_databases: [{ binding: "BD", database_name: "perfume-advisor", database_id: "POR_PREENCHER" }]`;
  - `vars: { REPOSITORIO: "tiagojvlourenco/perfume-advisor", ORIGEM_SITE: "https://tiagojvlourenco.github.io", CATALOGO_URL: "https://tiagojvlourenco.github.io/perfume-advisor/dados/catalogo.json", MODO: "sonda" }`.
- `ambiente.ts`: `interface Ambiente { BD: D1Database; GITHUB_TOKEN: string; CHAVE_ATUALIZACAO: string; REPOSITORIO: string; ORIGEM_SITE: string; CATALOGO_URL: string; MODO: 'sonda' | 'producao' }`.
- `armazem.ts`: tipos `OfertaRecolha = { ofertaId, lojaId, perfumeId, url, alvo: VarianteAlvo }` e `LojaRecolha = { lojaId, ativa, intervaloHoras, pausadaAte?, revisao: boolean, errosLeituraSeguidos: number }`, e a interface `ArmazemRecolha`:
  - `preparar()`: cria as tabelas, se não existirem, com `CREATE TABLE IF NOT EXISTS`;
  - `lerControlo(): Promise<Controlo>` e `guardarControlo(c: Partial<Controlo>)`, em que `Controlo = { sincronizadoEm?, catalogoGeradoEm?, candidatosAssinatura?, revisaoLimpaEm?, publicadoEm?, cicloIniciadoEm?, ultimaObservacaoEm?, pedidoManualEm?, pedidoManualPerfumeEm?: Record<string,string> }`;
  - `substituirConfiguracao(lojas: LojaRecolha[], ofertas: OfertaRecolha[])`: substitui as ofertas e lojas e mantém os estados das ofertas que continuam;
  - `ofertasDevidas(agora: Date, limite: number): Promise<Array<OfertaRecolha & { estado?: EstadoInterno }>>`:
    - aplica `ofertaDevida`;
    - exclui lojas inativas, pausadas ou em revisão;
    - devolve no máximo uma oferta por loja, ou várias da mesma loja se partilharem o URL;
    - ordena pela última tentativa mais antiga;
  - `guardarTentativa(ofertaId: string, estado: EstadoInterno, episodio?: Episodio)`;
  - `estadoLoja(lojaId)` e `guardarLoja(l: LojaRecolha)`;
  - `robots(lojaId): Promise<{ texto: string; lidoEm: string; disponivel: boolean } | undefined>` e `guardarRobots(...)`;
  - `paraPublicar(ano: number): Promise<{ estados: EstadoInterno[]; episodios: Episodio[]; lojas: LojaRecolha[]; contagens: Record<string, { ok; erros; bloqueios; ultimoErro? }> }>`;
  - `marcarPedidoManual(agora: Date, perfumeId?: string)`;
  - `substituirCandidatos(c: Candidato[])`, `candidatoDevido(agora: Date)`, `guardarResultadoCandidato(r: ResultadoDescoberta)` e `resultadosCandidatos()`;
  - `guardarSonda(linha: object)` e `lerSonda(): Promise<object[]>`.
- `testes/d1-sqlite.ts`: `criarD1Teste(): D1Database`. Adaptador mínimo sobre `node:sqlite` (`prepare().bind().first/all/run`, `batch`, `exec`), suficiente para `armazem-d1.ts`.
- `github.ts`: `criarGithub(token: string, repositorio: string, buscar = fetch)`, com `type Github = ReturnType<typeof criarGithub>`.
  - Cabeçalhos em todos os pedidos: `Authorization: Bearer <token>`, `User-Agent: perfume-advisor-recolha` e `X-GitHub-Api-Version: 2022-11-28`.
  - Devolve:
  - `lerTexto(caminho): Promise<string | undefined>`, com `GET /repos/{r}/contents/{caminho}?ref=main` e `Accept: application/vnd.github.raw`; 404 dá `undefined`;
  - `publicar(ficheiros: Record<string, string>, mensagem: string): Promise<'publicado' | 'conflito'>`, com esta sequência: GET `git/ref/heads/main` → GET `git/commits/{sha}` → POST `git/trees` (`base_tree`, entradas com `content`) → POST `git/commits` → PATCH `git/refs/heads/main` (`force: false`); 422 no PATCH → `'conflito'`;
  - recusa qualquer caminho fora de `dados/precos/` (exceto `manuais.json`), `dados/execucoes/` e `dados/descoberta/resultado.json`, lançando um erro.
- `pedido.ts`: `pedirPagina(url: string, leitor: LeitorLoja | undefined, buscar = fetch): Promise<ResultadoPedido>`, com
  `ResultadoPedido = { tipo: 'pagina'; texto: string; bytes: number; completo: boolean } | { tipo: 'http'; codigo: number } | { tipo: 'bloqueio'; codigo?: number } | { tipo: 'falha_rede'; mensagem: string }`:
  - cabeçalhos `User-Agent` (Global Constraints) e `Accept-Language: pt-PT`;
  - `redirect: 'manual'`, com no máximo 3 saltos e `AbortSignal.timeout(20_000)`;
  - 403 e 429 → `bloqueio`; 200 → `lerCorpoAte` com `leitor.completo`; 200 com `pareceDesafio` e sem dados → `bloqueio`.
  - Com `leitor` `undefined` (para robots.txt), lê o corpo inteiro até 2 MB.

- [ ] **Step 1: Escrever os testes que falham:**
  - armazém sobre `criarD1Teste()`: `ofertasDevidas` respeita uma oferta por loja, pausa, revisão e `pedidoManualEm`;
  - `substituirConfiguracao` mantém os estados;
  - `paraPublicar` devolve só os episódios do ano;
  - GitHub com `buscar` falso: a ordem dos 5 pedidos e o corpo da árvore; 422 dá `conflito`; caminho proibido lança erro;
  - pedido com `buscar` falso: redirecionamento duplo; 4.º redirecionamento → `http` 310; 429 → `bloqueio`; desafio → `bloqueio`; *timeout* → `falha_rede`; o cabeçalho `User-Agent` é o exato.
- [ ] **Step 2: Correr e ver falhar.** Run: `npx vitest run recolha`. Expected: FAIL.
- [ ] **Step 3: Implementar.** `npm install` na raiz (só `@cloudflare/workers-types`) e `npm install --prefix recolha` (gera `recolha/package-lock.json`, necessário para a publicação no Cloudflare).
- [ ] **Step 4: Correr e ver passar.** Run: `npm test && npm run tipos`. Expected: PASS. O aviso «SQLite is an experimental feature» é esperado e aceitável.
- [ ] **Step 5: Commit.** `git commit -m "Serviço de recolha: base D1, publicação no GitHub e pedido de página"`

---

### Task 9: Serviço — ciclo de cada minuto, publicação, pedidos manuais e modo de teste

**Files:**
- Create: `recolha/src/index.ts`, `recolha/src/ciclo.ts`, `recolha/src/publicacao.ts`, `recolha/src/sonda.ts`, `recolha/src/http.ts` e os respetivos `*.test.ts`

**Interfaces:**
- Consumes: Tarefas 2–4 e 8.
- Produces:
  - `executarMinuto(dep: { armazem: ArmazemRecolha; github: Github; buscar: typeof fetch; ambiente: Pick<Ambiente,'CATALOGO_URL'|'MODO'> }, agora: Date): Promise<AcaoExecutada>`, em que `AcaoExecutada = 'sincronizar' | 'publicar' | 'robots' | 'verificar' | 'candidato' | 'nada' | 'sonda'`.
  - Escolha da ação, por esta ordem; cada execução faz no máximo uma:
    1. **sincronizar**, se `sincronizadoEm` tiver mais de 60 minutos:
       - lê `CATALOGO_URL` e, com o GitHub, `dados/descoberta/candidatos.json`;
       - só chama `substituirConfiguracao` se `geradoEm` do catálogo for diferente de `catalogoGeradoEm`, e só chama `substituirCandidatos` se o conteúdo dos candidatos mudou (`candidatosAssinatura`); caso contrário, só atualiza `sincronizadoEm`;
       - monta as lojas (só as `ativa` com `conector: 'pagina_produto'` e termos) e as ofertas, com `VarianteAlvo` a partir do perfume e da variante;
       - tira as lojas da revisão quando o catálogo mudou ou na primeira sincronização depois de `inicioDoCiclo(agora)` (`revisaoLimpaEm`).
    2. **publicar**, se houve observação depois de `publicadoEm` e nenhuma oferta está devida, ou se forem 10:00 de Lisboa ou mais e houver observações por publicar.
    3. **robots**, se uma loja com ofertas devidas não tem cópia do robots.txt com menos de 24 h:
       - 404 → texto vazio;
       - 5xx ou falha → `disponivel: false`, o que bloqueia essa loja até à cópia seguinte.
    4. **verificar** até N ofertas devidas (`N = 2`, a ajustar na Tarefa 12):
       - URL proibido pelo robots → falha `erro_leitura`, com a mensagem «proibido pelo robots.txt», sem pedido;
       - `pedirPagina` → leitor → `confirmarVariante` → `registarTentativa`;
       - bloqueio → loja em pausa 24 h;
       - três `erro_leitura` seguidos → `revisao`.
    5. **candidato**: um candidato devido, com resultado em `guardarResultadoCandidato`.
    6. Caso contrário, **nada**.
  - `montarPublicacao(dados, ofertasExistentes: Set<string>, agora: Date): Record<string, string>`:
    - `dados/precos/atual.json`: array ordenado por `ofertaId`, com os campos de `EstadoOferta` (os internos ficam de fora), só ofertas existentes;
    - `dados/precos/recolha.json`;
    - `dados/precos/historico/AAAA.jsonl`;
    - `dados/execucoes/AAAA-MM.jsonl`: conteúdo atual lido com `github.lerTexto`, mais uma linha;
    - `dados/descoberta/resultado.json`, se houver resultados.

    Todos têm de passar nos esquemas da Tarefa 1. A mensagem do *commit* é «Preços: publicação automática de {dd/mm/aaaa}». Em `conflito`, tenta na execução seguinte. `ofertasExistentes` vem de `github.lerTexto('dados/ofertas.json')` no momento de publicar.
  - Modo `sonda` (`sonda.ts`): ignora o ciclo.
    - Percorre os lotes `[[primor],[notino],[pec],[douglas],[primor,notino],[pec,douglas],[primor,notino,pec],[notino,pec,douglas]]`, um por execução, com as páginas fixas das amostras da Tarefa 3.
    - Cada lote só grava a sua linha (`guardarSonda`) no fim da execução, com `{ lote, inicio, paginas: [{ lojaId, codigo, bytes, completo, ofertasLidas, comPreco, comEan, comVolume, precoCentimos }] }`.
    - Depois do último lote, publica `dados/execucoes/sonda.json` (`{ publicadoEm, lotes }`) e pára.
    - As páginas fixas já foram confirmadas como permitidas pelo robots.txt de cada loja (Tarefa 2 e Fase 0).
  - `http.ts`: `tratarPedido(pedido: Request, dep, agora): Promise<Response>`:
    - `OPTIONS` → 204 com `Access-Control-Allow-Origin: ORIGEM_SITE`, `Access-Control-Allow-Methods: POST`, `Access-Control-Allow-Headers: Authorization`;
    - `POST /atualizar[?perfume=<id>]`:
      - `Origin` diferente de `ORIGEM_SITE` → 403 `{ "erro": "origem" }`;
      - chave errada (comparação em tempo constante) → 401 `{ "erro": "chave" }`;
      - geral mais do que uma vez por hora, ou por perfume mais do que de 5 em 5 minutos → 429 `{ "erro": "cedo", "tentarDepoisDe": ISO }`;
      - perfume sem ofertas → 400 `{ "erro": "perfume" }`;
      - sucesso → 202 `{ "aceite": true, "ofertas": n }`;
    - qualquer outro caminho → 404.
  - `index.ts`: `export default { scheduled, fetch }`. Chama `armazem.preparar()` só quando a primeira leitura do controlo falha por falta de tabela.

- [ ] **Step 1: Escrever os testes que falham** (armazém `criarD1Teste`, `buscar` falso com as amostras da Tarefa 3):
  - ciclo completo de um dia: sincroniza às 03:05 de Lisboa, verifica 2 ofertas por minuto de lojas diferentes, publica quando a fila esvazia e não faz nada no minuto seguinte;
  - robots proíbe → sem pedido à loja;
  - loja bloqueada fica pausada 24 h e as outras continuam;
  - três erros de leitura → revisão; as sincronizações de hora a hora não a tiram da revisão, mas a primeira do ciclo seguinte tira;
  - sincronização sem alterações no catálogo não reescreve a configuração;
  - publicação: ficheiros válidos pelos esquemas da Tarefa 1; oferta removida do `ofertas.json` não aparece (Review Focus 3);
  - pedido manual: 401 sem chave, 403 com outra origem, 202 e as ofertas ficam devidas, 429 na segunda vez;
  - sonda: 8 execuções gravam 8 linhas e a 9.ª publica `sonda.json`.
- [ ] **Step 2: Correr e ver falhar.** Run: `npx vitest run recolha`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr e ver passar.** Run: `npm test && npm run tipos && npm run dados:validar`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Serviço de recolha: ciclo por minuto, publicação, atualização manual e modo de teste"`

---

### Task 10: Gestão na app

**Files:**
- Create: `app/src/ecras/Gestao.tsx`, `app/src/ecras/Gestao.test.tsx`, `app/src/dados/servicoRecolha.ts`, `app/src/dados/servicoRecolha.test.ts`
- Modify: `app/src/rotas.tsx` (rota `gestao`), `app/src/ecras/Definicoes.tsx` (ligação «Gestão da recolha de preços»), `app/src/componentes/PrecosPerfume.tsx` (botão «Atualizar preços deste perfume»), `e2e/precos.spec.ts`

**Interfaces:**
- Consumes: contrato HTTP da Tarefa 9 e `recolha` do catálogo publicado.
- Produces (`servicoRecolha.ts`):
  - `ENDERECO_RECOLHA: string | undefined`, uma constante preenchida na Tarefa 12, até lá `undefined`;
  - `lerChave(): string | undefined`, `guardarChave(c: string)` e `esquecerChave()`, em `localStorage['pa.chaveAtualizacao']`;
  - `pedirAtualizacao(perfumeId?: string, buscar = fetch): Promise<{ tipo: 'aceite'; ofertas: number } | { tipo: 'cedo'; tentarDepoisDe: string } | { tipo: 'chave' } | { tipo: 'sem_servico' } | { tipo: 'erro' }>`.
- **Ecrã Gestão:**
  - data da última publicação e do último ciclo;
  - uma linha por loja com o estado (`ativa` → «Ativa», `pausada` → «Em pausa até {formatarDataHora}», `revisao` → «Precisa de revisão», `manual` → «Só preços manuais»), as contagens e o último erro;
  - ofertas em erro (incluindo «a página deixou de existir») e páginas por confirmar (`nao_verificada`);
  - campo da chave com «Guardar», «Esquecer chave» e «Atualizar agora».
  - Mensagens:
    - `aceite` → «Pedido aceite: {n} páginas. A atualização demora 1 a 2 horas.» (para um perfume, «… demora poucos minutos.»);
    - `cedo` → «Já foi pedida uma atualização. Pode pedir outra depois das {hh:mm}.»;
    - `chave` → «A chave não está certa.»;
    - `sem_servico` → «O serviço de recolha ainda não está configurado.».

- [ ] **Step 1: Escrever os testes que falham:**
  - com `buscar` falso, cada resposta do serviço dá a mensagem certa;
  - sem chave, «Atualizar agora» fica desativado;
  - «Esquecer chave» limpa o `localStorage`;
  - o botão da ficha só aparece com a chave guardada e o serviço configurado;
  - E2E: Definições → Gestão mostra as lojas do catálogo de teste.
- [ ] **Step 2: Correr e ver falhar.** Run: `npx vitest run app/src`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr e ver passar.** Run: `npm test && npm run tipos && npm run e2e -- --trace off`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Gestão da recolha: estado das lojas, erros e atualização manual"`

---

### Task 11: Termos das lojas e ficha de cada loja

**Files:**
- Create: `docs/LOJAS.md`
- Modify: `dados/lojas.json`

- [ ] **Step 1: Encontrar e ler os termos de utilização de cada loja da 1.ª vaga.**
  - Primor, Notino (o PDF das condições gerais PT, `https://i.notino.com/files/15/condicoes_gerais_pt.pdf`), Perfumes & Companhia (aviso legal) e Douglas, com a Firecrawl; estimativa de 10 a 20 créditos.
  - Procurar cláusulas sobre acesso automático, robôs, extração de dados e reprodução de conteúdos.
- [ ] **Step 2: Escrever `docs/LOJAS.md`**, com uma secção por loja (as 7):
  - URL e data dos termos e resumo da cláusula relevante, citada;
  - robots.txt e data;
  - dados na página (das Tarefas 3 e 12);
  - decisão: `pagina_produto` ou `manual`;
  - nota de portes, se a loja a publica.
- [ ] **Step 3: Escrever `dados/lojas.json`:**
  - as 4 lojas da 1.ª vaga com `conector: 'pagina_produto'` só se os termos o permitirem, `termos: { url, revistosEm, resumo }` e `ativa: true`;
  - as 3 da 2.ª vaga com `ativa: false`.
  - Se uns termos proibirem o acesso automático, essa loja fica `conector: 'manual'` e diz-se ao utilizador.
- [ ] **Step 4: Validar.** Run: `npm run dados:validar && npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "Lojas: termos lidos e decisão por loja"`. Indicar ao utilizador os créditos gastos.

---

### Task 12: Configuração no Cloudflare e teste real (PAUSA: precisa do utilizador)

**Files:**
- Modify: `docs/OPERACAO.md` (secção «Recolha de preços: configuração e manutenção»), `recolha/wrangler.jsonc`, `app/src/dados/servicoRecolha.ts`, `docs/LOJAS.md`

- [ ] **Step 1: Escrever o guia em `docs/OPERACAO.md`**, passo a passo, com os nomes dos menus do Cloudflare e do GitHub:
  1. Criar uma conta gratuita no Cloudflare.
  2. Criar a base D1 `perfume-advisor` e enviar o identificador ao Claude.
  3. Criar o Worker a partir do repositório (Workers & Pages → Create → GitHub → `perfume-advisor`), com a pasta raiz `recolha`, o comando de publicação `npx wrangler deploy` e o ramo `main`.
  4. Criar um token do GitHub de granularidade fina: só o repositório `perfume-advisor`, permissão Contents com leitura e escrita, validade de 1 ano. Guardá-lo como segredo `GITHUB_TOKEN` do Worker e anotar a data de validade.
  5. Criar uma chave longa e aleatória, com o gestor de palavras-passe, e guardá-la como segredo `CHAVE_ATUALIZACAO`.
  6. Enviar ao Claude o endereço `*.workers.dev` do Worker, que não é segredo.

  Incluir também: como ver as execuções no painel e como renovar o token.

  Antes de escrever o passo 3, confirmar na documentação do Cloudflare se a publicação automática a partir do GitHub (Workers Builds) está incluída no plano gratuito, e com que limites (Firecrawl, cerca de 1 crédito). Se não estiver, o guia passa a usar a publicação manual com `wrangler deploy`, feita pelo utilizador.
- [ ] **Step 2: Commit, push e PAUSA.**
  - Commit: `git commit -m "Guia de configuração da recolha no Cloudflare"`.
  - Enviar ao utilizador o resumo dos 6 passos e terminar a vez.
  - Nada de segredos na conversa: o utilizador escreve-os só no painel do Cloudflare.
- [ ] **Step 3: Quando o utilizador enviar o identificador e o endereço:**
  - preencher `database_id` e `ENDERECO_RECOLHA`, com `MODO: "sonda"`;
  - fazer commit e push; o Cloudflare publica sozinho;
  - agendar uma verificação daqui a 20 minutos (`send_later`) e terminar a vez.
- [ ] **Step 4: Ler `dados/execucoes/sonda.json` (git pull) e decidir.** Registar cada decisão no registo de execução como `Ruling:` e em `docs/LOJAS.md`:
  - N = o maior número de páginas por execução com todos os lotes desse tamanho completos (1, 2 ou 3);
  - lojas com bloqueio → `conector: 'manual'`;
  - lojas sem nenhum lote completo, mesmo com N = 1 → parar e falar com o utilizador (recurso: abordagem C, Mac);
  - Primor: comparar o `precoCentimos` lido com o PVP visível na página (Firecrawl, formato `markdown`, 1 crédito); se for o PVR, corrigir o leitor com teste RED→GREEN.
- [ ] **Step 5: Pôr em produção.**
  - `MODO: "producao"` e N decidido em `ciclo.ts`, com o teste da Tarefa 9 atualizado;
  - `dados/lojas.json` atualizado;
  - commit `git commit -m "Recolha em produção com N páginas por execução"`.

---

### Task 13: Descoberta das páginas (PAUSA: espera pelo serviço)

**Files:**
- Modify: `dados/descoberta/candidatos.json`, `dados/ofertas.json`, `dados/catalogo/perfumes/**` (EAN com `eanFonte`), `docs/LOJAS.md`

- [ ] **Step 1: Pesquisar os candidatos.** Uma pesquisa Firecrawl por perfume, com `includeDomains` limitado às lojas ativas, `limit: 10` e sem extração de conteúdo. Tudo numa só tarefa da Firecrawl; dizer ao utilizador os créditos gastos (estimativa de 55 a 110).
  - Guardar em `candidatos.json` só os URL de páginas de produto: `primor.eu/pt_pt/*.html`, `notino.pt/<marca>/<produto>/`, `perfumesecompanhia.pt/pt/*.html` e `douglas.pt/p/*`.
  - Na Notino, também os URL de cada tamanho, que o serviço descobre na própria página.
- [ ] **Step 2: Commit, push e esperar.** Commit `git commit -m "Descoberta: candidatos às páginas de cada perfume"`. Agendar uma verificação daqui a 3 horas (`send_later`) e terminar a vez.
- [ ] **Step 3: Rever `dados/descoberta/resultado.json` e gravar as ofertas.** Uma oferta é aceite quando, para uma variante do catálogo, o leitor encontrou o mesmo formato, volume e concentração; também é aceite quando a variante tem EAN e a página tem o mesmo EAN.
  - O primeiro EAN lido para uma variante entra no catálogo com `eanFonte = { url da página, consultadaEm, tipo: 'retalhista' }`. A ordem de preferência das fontes é Primor, Notino e depois Douglas: são as que dão o volume.
  - EAN diferente noutra loja para o mesmo tamanho → a oferta fica sem `confirmadaPor` e vai para a lista «Por confirmar» em `docs/LOJAS.md`.
  - Perfumes & Companhia: só por EAN já conhecido.
  - Gravar `ofertas.json` com ids `<lojaId>-<varianteId>`, `origem: 'automatica'` e `confirmadaPor: 'ean'`.
- [ ] **Step 4: Validar e publicar.** Run: `npm run dados:validar && npm test`. Expected: PASS. Commit `git commit -m "Ofertas e códigos de barras das lojas da 1.ª vaga"` e push. O serviço sincroniza no ciclo seguinte.

---

### Task 14: Documentação e fecho

**Files:**
- Modify: `docs/ARQUITETURA.md` (§6: plano gratuito, ciclo por minuto, D1 e ficheiros que o serviço escreve), `docs/OPERACAO.md` (pedir uma atualização, ler a Gestão, renovar o token), `README.md` (linha da Fase 3), `docs/superpowers/specs/2026-12-15-fase-3-precos-design.md` (estado «Aprovado a 15/12/2026»)

- [ ] **Step 1: Atualizar a documentação.**
- [ ] **Step 2: Verificação final.** Run: `npm run dados:validar && npm test && npm run tipos && npm run e2e -- --trace off && npm run build`. Expected: tudo PASS.
- [ ] **Step 3: Confirmar o primeiro ciclo real:**
  - depois do primeiro ciclo de produção, `dados/precos/atual.json` tem preços, `recolha.json` tem `publicadoEm` e o CI passou;
  - o site publicado mostra preços (Firecrawl sobre `catalogo.json`, 1 crédito).
- [ ] **Step 4: Commit.** `git commit -m "Fase 3: documentação e fecho"`

## Verificação final

- `npm run dados:validar` → «✓ Dados válidos (55 perfumes)».
- `npm test`, `npm run tipos`, `npm run e2e -- --trace off` e `npm run build` passam.
- O CI do GitHub passa no `main` depois da primeira publicação automática.
- Na ficha de um perfume com ofertas, cada preço mostra a loja, o estado e a data, e o melhor preço só compara o mesmo tamanho.
