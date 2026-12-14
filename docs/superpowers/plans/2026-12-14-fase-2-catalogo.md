# Fase 2 — Catálogo: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Catálogo inicial verificado (até 60 perfumes) com pesquisa tolerante a erros, filtros combináveis, ordenação e ficha por perfume.

**Architecture:** A lógica de pesquisa, filtros, ordenação e estado do endereço é TypeScript puro em `core/catalogo/`, testado sem navegador. Os ecrãs React (`app/src/ecras/Explorar.tsx`, `Ficha.tsx`) só ligam essa lógica ao catálogo que a app já carrega (`useCatalogo`). Os dados entram como ficheiros JSON em `dados/catalogo/`, validados pelo contrato da Fase 1.

**Tech Stack:** React 19.3, react-router 8.5 (hash), Zod 4.6, Tailwind 4.3, Vitest 5 + Testing Library, Playwright 1.63. Sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-12-13-fase-2-catalogo-design.md` (desenho) e `docs/ARQUITETURA.md` §11 (plano por fases).

## Global Constraints

- Todo o texto visível em português europeu.
- Campo sem fonte: mostrar exatamente «Informação não disponível».
- Sem dependências novas (nem bibliotecas de pesquisa aproximada).
- Só perfumes `estado: "verificado"` são publicados; um dado de retalhista aparece sempre identificado como tal.
- Sem fotografias nem texto copiado das marcas; o resumo é nosso.
- Notas: pirâmide só quando a marca a dá; senão «Notas principais».
- Testes de unidade com Vitest (`npm test`), tipos com `npm run tipos`, dados com `npm run dados:validar`, ponta a ponta com `npm run e2e`.
- Importações de `core/` pela alias `@core` na app; caminhos relativos em `e2e/`.

## Review Focus

1. Nomes com sinais e símbolos (J’adore, N°5, Sì, Idôle, Olympéa, Thé Vert) têm de ser encontrados escrevendo sem acentos nem símbolos: «jadore», «n5», «si», «idole». → Teste na Tarefa 3.
2. Endereços com valores desconhecidos (`genero=foo`, família ou marca inexistente, `ordem=xyz`) são ignorados sem erro. → Teste na Tarefa 4.
3. Ficha de um perfume sem campos opcionais: cada bloco mostra «Informação não disponível», nunca «undefined» nem um título vazio. → Teste na Tarefa 6.
4. Nomes longos no iPhone não criam deslocamento horizontal na lista nem na ficha. → Teste E2E na Tarefa 7.
5. Voltar da ficha para Explorar mantém a pesquisa e os filtros. → Teste E2E na Tarefa 7.

---

### Task 1: Contrato e taxonomia do catálogo

**Files:**
- Modify: `core/dados/esquemas.ts`, `core/dados/esquemas.test.ts`
- Modify: `dados/catalogo/familias.json`, `dados/catalogo/acordes.json`
- Create: `docs/CATALOGO.md`

**Interfaces:**
- Produces: `FonteEsquema.tipo` passa a aceitar `'classificacao_propria'`; `PerfumeEsquema` recusa essa fonte fora de `familia` e recusa `verificado` sem variantes.

- [ ] **Step 1: Testes que falham** em `core/dados/esquemas.test.ts`:

```ts
it('aceita classificação própria na família', () => {
  const p = perfumeExemplo({ familia: { id: 'amadeirada', fonte: { ...fonte, tipo: 'classificacao_propria' } } })
  expect(PerfumeEsquema.safeParse(p).success).toBe(true)
})
it('recusa classificação própria nas notas', () => {
  const p = perfumeExemplo()
  p.notas!.fonte = { ...p.notas!.fonte, tipo: 'classificacao_propria' }
  expect(mensagens(PerfumeEsquema.safeParse(p))).toContain('notas.fonte: a classificação própria só se usa na família')
})
it('recusa perfume verificado sem tamanhos', () => {
  expect(mensagens(PerfumeEsquema.safeParse(perfumeExemplo({ variantes: [] }))))
    .toContain('variantes: um perfume verificado tem de ter pelo menos um tamanho')
})
it('aceita rascunho sem tamanhos', () => {
  expect(PerfumeEsquema.safeParse(perfumeExemplo({ estado: 'rascunho', variantes: [] })).success).toBe(true)
})
```

(`mensagens` = as mensagens de `problemasDoEsquema`; usar o auxiliar que o ficheiro já tiver ou criá-lo no teste.) A verificação da fonte própria cobre `descricao`, `anoLancamento`, `perfumistas`, `notas` e cada `variantes[i]`.

- [ ] **Step 2:** `npx vitest run core/dados/esquemas.test.ts` → FAIL (os três novos casos de recusa/aceitação).
- [ ] **Step 3: Implementar** no `FonteEsquema` e no `superRefine` de `PerfumeEsquema`, com as mensagens exatas acima.
- [ ] **Step 4:** `npx vitest run core/dados/esquemas.test.ts` → PASS.
- [ ] **Step 5: Taxonomia.** `familias.json`: as 11 famílias do desenho (§5.3), ids `citrica, aromatica, aquatica, verde, floral, frutada, chipre, amadeirada, ambar, gourmand, couro`, nome e uma descrição curta escrita por nós. `acordes.json` (categorias de notas): `citrico, aromatico, aquatico, verde, floral, frutado, especiado, amadeirado, ambarado, resinoso, gourmand, almiscarado, couro, terroso`. Nomes em PT-PT.
- [ ] **Step 6: `docs/CATALOGO.md`:** regras de fonte por campo (tabela do desenho §5.1), fonte de recurso (§5.2), regra das famílias com a tabela de correspondência das palavras das marcas («boisé aromatique», «aromatic woody», «amadeirado aromático» → Amadeirada, etc.), regra da pirâmide, como escrever o resumo (2–3 frases, perfil olfativo a partir das notas oficiais, sem slogans), passo a passo para acrescentar ou corrigir um perfume pelo GitHub (ficheiros, ids, `npm run dados:validar`, ou pedir-me), e a secção «Por verificar» (vazia por agora).
- [ ] **Step 7:** `npm run dados:validar` → `✓ Dados válidos (0 perfumes)`; `npm test` → todos passam.
- [ ] **Step 8: Commit** `Contrato do catálogo: classificação própria da família e tamanho obrigatório; taxonomia base`.

### Task 2: Normalização de texto e distância de edição

**Files:**
- Create: `core/catalogo/texto.ts`, `core/catalogo/texto.test.ts`

**Interfaces:**
- Produces: `normalizar(t: string): string`; `palavras(t: string): string[]`; `distanciaAte(a: string, b: string, max: number): number` (devolve `max + 1` quando passa de `max`).

- [ ] **Step 1: Testes que falham:**

```ts
expect(normalizar('  J’adore ')).toBe('jadore')
expect(normalizar("J'adore")).toBe('jadore')
expect(normalizar('Idôle')).toBe('idole')
expect(normalizar('N°5')).toBe('n 5')
expect(normalizar('Eau Parfumée au Thé Vert')).toBe('eau parfumee au the vert')
expect(normalizar('Bleu-de-Chanel')).toBe('bleu de chanel')
expect(palavras('Bleu de Chanel')).toEqual(['bleu', 'de', 'chanel'])
expect(distanciaAte('sauvage', 'sauvage', 2)).toBe(0)
expect(distanciaAte('sovage', 'sauvage', 2)).toBe(2)
expect(distanciaAte('suavage', 'sauvage', 1)).toBe(1) // duas letras trocadas contam 1
expect(distanciaAte('invictus', 'eros', 2)).toBe(3)
```

- [ ] **Step 2:** `npx vitest run core/catalogo/texto.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3: Implementar.** `normalizar`: NFD, retirar marcas diacríticas, minúsculas, retirar apóstrofos (’ ' ` ´), o resto que não seja letra ou algarismo passa a espaço, espaços colapsados. `distanciaAte`: Damerau-Levenshtein na variante «optimal string alignment», com corte em `max`.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: Commit** `Pesquisa: normalização de texto e distância de edição`.

### Task 3: Vista dos perfumes e pesquisa

**Files:**
- Create: `core/catalogo/vista.ts`, `core/catalogo/pesquisa.ts`, `core/catalogo/pesquisa.test.ts`, `core/catalogo/vista.test.ts`
- Create: `core/catalogo/testes/exemplo.ts` (catálogo de EXEMPLO com ~8 perfumes; só testes, nunca publicado)

**Interfaces:**
- Consumes: `CatalogoPublicado`, `normalizar`, `palavras`, `distanciaAte`.
- Produces:

```ts
export interface PerfumeVista {
  perfume: Perfume
  marca: Marca
  linha?: Linha
  familia?: Familia
  notas: Nota[] // sem repetições, ordem saída → coração → fundo → semPiramide
}
export function criarVistas(c: CatalogoPublicado): PerfumeVista[]
export interface Indice { /* opaco */ }
export function criarIndice(vistas: PerfumeVista[]): Indice
export function pesquisar(indice: Indice, termo: string): PerfumeVista[] // termo vazio → todas, pela ordem de entrada
export function catalogoExemplo(): CatalogoPublicado // em testes/exemplo.ts
```

- [ ] **Step 1: Testes que falham** (`pesquisa.test.ts`, sobre `catalogoExemplo()` com, pelo menos: «Sauvage» EDT e EDP da marca «Dior»; «Bleu de Chanel» da «Chanel»; «J’adore» da Dior; «N°5» da Chanel; «Sì» da «Armani»; «Idôle» da «Lancôme»; um perfume cujo único elo a «bergamota» seja a nota, e uma nota com sinónimo «bergamote»):
  - `'sauvag'` → os dois Sauvage primeiro; `'sovage'` → os dois Sauvage.
  - `'jadore'`, `'j adore'`, `'J’adore'` → J’adore; `'n5'` e `'n°5'` → N°5; `'si'` → Sì; `'idole'` → Idôle (Review Focus 1).
  - `'dior'` → todos os Dior; `'bergamote'` → os perfumes com bergamota.
  - Ordem: um perfume com o termo no nome vem antes de um que só o tem na marca, e este antes de um que só o tem nas notas; exata antes de aproximada.
  - Palavras de 4 letras ou menos não aceitam erros: `'oud'` não encontra «out»; com várias palavras, todas têm de corresponder (`'bleu chanel'` → Bleu de Chanel apenas).
  - `''` e `'   '` → todos.
  - `vista.test.ts`: `criarVistas` liga marca, linha, família e notas pelos ids; uma nota repetida em duas camadas aparece uma vez.
- [ ] **Step 2:** `npx vitest run core/catalogo` → FAIL.
- [ ] **Step 3: Implementar** `criarVistas`, `criarIndice` (pré-normaliza nome, linha, marca e notas com sinónimos, e guarda também a versão sem espaços para «n5» e «bleudechanel») e `pesquisar` (regras do desenho §5.6: prefixo, 1 erro a partir de 5 letras, 2 a partir de 9; pontuação por campo nome > linha > marca > notas).
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: Commit** `Pesquisa tolerante a acentos e pequenos erros sobre nome, marca e notas`.

### Task 4: Filtros, ordenação e estado no endereço

**Files:**
- Create: `core/catalogo/filtros.ts`, `core/catalogo/filtros.test.ts`, `core/catalogo/endereco.ts`, `core/catalogo/endereco.test.ts`, `core/catalogo/rotulos.ts`

**Interfaces:**
- Consumes: `PerfumeVista`, `catalogoExemplo`.
- Produces:

```ts
export type Faceta = 'genero' | 'familia' | 'concentracao' | 'marca' | 'nota'
export type Filtros = Record<Faceta, string[]>
export const FILTROS_VAZIOS: Filtros
export function filtrar(vistas: PerfumeVista[], f: Filtros): PerfumeVista[]
export function contarOpcoes(vistas: PerfumeVista[], f: Filtros, faceta: Faceta): Map<string, number>
export type Ordem = 'relevancia' | 'nome' | 'marca'
export function ordenar(vistas: PerfumeVista[], ordem: Ordem): PerfumeVista[]
// endereco.ts
export interface EstadoExplorar { termo: string; filtros: Filtros; ordem: Ordem }
export function lerEstado(p: URLSearchParams, c: CatalogoPublicado): EstadoExplorar
export function escreverEstado(e: EstadoExplorar): URLSearchParams
// rotulos.ts
export const ROTULO_CONCENTRACAO: Record<Perfume['concentracao'], string> // 'eau_de_parfum' → 'Eau de Parfum', …, 'eau_fraiche' → 'Eau Fraîche', 'outra' → 'Outra'
export const ROTULO_GENERO: Record<Perfume['genero'], string> // 'Masculino' | 'Feminino' | 'Unissexo'
export const ROTULO_FONTE: Record<Fonte['tipo'], string> // 'marca_oficial' → 'Site oficial da marca', 'retalhista' → 'Perfumaria', 'classificacao_propria' → 'Classificação do Perfume Advisor', …
```

- [ ] **Step 1: Testes que falham:**
  - `filtrar`: dentro de uma faceta é «ou» (`genero: ['masculino','unissexo']`); entre facetas é «e» (`genero:['masculino'], marca:['dior']`); `nota: ['bergamota']` apanha a nota em qualquer camada; `FILTROS_VAZIOS` devolve tudo.
  - `contarOpcoes(vistas, {…genero:['masculino']}, 'genero')` conta também `feminino` (ignora a própria faceta) e `contarOpcoes(…, 'marca')` só conta masculinos.
  - `ordenar(…,'nome')` por nome com `localeCompare('pt')` e, empatado, por concentração; `'marca'` por marca e depois nome; `'relevancia'` mantém a ordem recebida.
  - `lerEstado(new URLSearchParams('q=sauvag&genero=masculino&genero=foo&marca=inexistente&ordem=xyz'), c)` → `{ termo: 'sauvag', filtros: {…genero:['masculino']}, ordem: 'relevancia' }` (Review Focus 2); sem `q` e sem `ordem` → `ordem: 'nome'`.
  - `escreverEstado` omite o que está vazio e a ordem por omissão; `lerEstado(escreverEstado(e))` devolve `e`.
- [ ] **Step 2:** `npx vitest run core/catalogo` → FAIL.
- [ ] **Step 3: Implementar** os três ficheiros. `lerEstado` só aceita valores que existam no catálogo (géneros e concentrações do enum, ids de família, marca e nota presentes).
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: Commit** `Filtros combináveis, ordenação e estado de Explorar no endereço`.

### Task 5: Ecrã Explorar

**Files:**
- Create: `app/src/componentes/CartaoPerfume.tsx`, `app/src/componentes/FolhaFiltros.tsx`
- Modify: `app/src/ecras/Explorar.tsx`
- Create: `app/src/ecras/Explorar.test.tsx`
- Modify: `app/src/testes/catalogo.ts` (exportar `catalogoExemplo` publicado para os testes da app)

**Interfaces:**
- Consumes: `useCatalogo`, `criarVistas`, `criarIndice`, `pesquisar`, `filtrar`, `contarOpcoes`, `ordenar`, `lerEstado`, `escreverEstado`, rótulos.
- Produces: `CartaoPerfume({ vista, nivel? }: { vista: PerfumeVista; nivel?: 'lista' | 'destaque' })` — ligação para `/perfume/<id>` no nível lista; usado também pela ficha (Tarefa 6).

- [ ] **Step 1: Testes que falham** (`Explorar.test.tsx`, com `createMemoryRouter(rotas, …)` e `ProvedorCatalogo` como em `Estrutura.test.tsx`):
  - Sem pesquisa: mostra «N perfumes» e um cartão por perfume, ordenados por nome.
  - Escrever «sovage» na caixa «Pesquisar» deixa só os Sauvage e atualiza a contagem.
  - Abrir «Filtros», marcar «Masculino» e «Dior», fechar: aparecem as etiquetas «Masculino» e «Dior», cada uma com botão «Retirar …»; o botão mostra «Filtros · 2».
  - Uma opção que daria 0 perfumes está desativada e mostra «(0)».
  - Sem resultados: «Nenhum perfume corresponde à pesquisa.» e botão «Limpar pesquisa e filtros» que repõe tudo.
  - Abrir `/explorar?q=dior&genero=masculino` mostra o estado lido do endereço (caixa preenchida, etiqueta ativa).
  - Catálogo vazio: mantém o estado vazio atual do Início («Ainda não há perfumes no catálogo.»).
- [ ] **Step 2:** `npx vitest run app/src/ecras/Explorar.test.tsx` → FAIL.
- [ ] **Step 3: Implementar.** Estado só no endereço (`useSearchParams`, `replace: true` ao escrever). Folha de filtros: `div role="dialog" aria-modal="true" aria-label="Filtros"`, fecha com «Fechar» e com Escape, foco no título ao abrir e de volta ao botão ao fechar. Ordenar: `<select aria-label="Ordenar">` com «Relevância» (só com pesquisa), «Nome», «Marca». Cartão: fundo areia, marca em versaletes, nome em `font-titulo`, concentração; grelha de 2 colunas no iPhone, 3–4 no Mac; texto longo parte linha.
- [ ] **Step 4:** mesmo comando → PASS; `npm test` → todos passam.
- [ ] **Step 5: Commit** `Explorar: pesquisa, filtros combináveis e ordenação`.

### Task 6: Ficha do perfume

**Files:**
- Create: `app/src/ecras/Ficha.tsx`, `app/src/ecras/Ficha.test.tsx`
- Modify: `app/src/rotas.tsx` (rota `perfume/:id`)

**Interfaces:**
- Consumes: `criarVistas`, `CartaoPerfume`, rótulos, `formatarData`.

- [ ] **Step 1: Testes que falham:**
  - `/perfume/<id>` mostra a marca, o nome (h1), «Eau de Parfum · Masculino · <família>», o resumo, e os tamanhos («60 ml», «100 ml», «100 ml (recarga)»).
  - Com pirâmide: secções «Saída», «Coração», «Fundo» com os nomes das notas. Só com `semPiramide`: «Notas principais» e nenhuma das três.
  - Perfume de exemplo sem família, ano, perfumista: cada um mostra «Informação não disponível» (Review Focus 3). «Estação e ocasiões», «Fixação e projeção» e «Perfumes semelhantes» mostram «Informação não disponível». «Preços» mostra «Ainda não há preços para este perfume.».
  - «Fontes» lista cada fonte diferente uma vez: rótulo (`ROTULO_FONTE`), domínio como ligação (abre noutro separador, `rel="noopener"`) e «consultada em 13/12/2026».
  - Id inexistente: «Perfume não encontrado» e ligação «Ir para Explorar».
  - Durante o carregamento: «A carregar o catálogo…».
- [ ] **Step 2:** `npx vitest run app/src/ecras/Ficha.test.tsx` → FAIL.
- [ ] **Step 3: Implementar.** Ligação «‹ Explorar» no topo: volta no histórico quando se chegou de dentro da app, senão vai para `/explorar`. O separador Explorar fica ativo na navegação enquanto se vê uma ficha.
- [ ] **Step 4:** mesmo comando → PASS; `npm test` → todos passam.
- [ ] **Step 5: Commit** `Ficha do perfume com fontes e campos não disponíveis assinalados`.

### Task 7: Pesquisa rápida no Início e testes ponta a ponta

**Files:**
- Modify: `app/src/ecras/Inicio.tsx`, `app/src/componentes/Estrutura.test.tsx` (ou novo `Inicio.test.tsx`)
- Create: `e2e/explorar.spec.ts`

- [ ] **Step 1: Teste que falha:** no Início com perfumes, escrever «sauvage» em «Pesquisar perfumes» e submeter leva a Explorar com a caixa preenchida e os resultados filtrados.
- [ ] **Step 2:** correr o teste → FAIL. **Step 3:** implementar (formulário `role="search"`, navega para `/explorar?q=…`). **Step 4:** → PASS.
- [ ] **Step 5: E2E** `e2e/explorar.spec.ts` com `test.use({ serviceWorkers: 'block' })` e `page.route('**/dados/catalogo.json', …)` a servir `catalogoExemplo()` (importado por caminho relativo de `core/catalogo/testes/exemplo.ts`):
  - pesquisa «sovage» → cartões Sauvage; abrir um → ficha; «‹ Explorar» → a caixa continua com «sovage» e os mesmos cartões (Review Focus 5);
  - filtro Masculino + marca → contagem certa;
  - em Explorar e na ficha, `document.documentElement.scrollWidth <= clientWidth` (Review Focus 4), em todos os projetos.
- [ ] **Step 6:** `npm run e2e` → todos passam (WebKit só na CI).
- [ ] **Step 7: Commit** `Pesquisa rápida no Início e testes ponta a ponta de Explorar e da ficha`.

### Task 8: Catálogo — masculinos

**Files:**
- Modify: `dados/catalogo/marcas.json`, `linhas.json`, `notas.json`
- Create: `dados/catalogo/perfumes/<marca>/<id>.json` (um por perfume)
- Modify: `docs/CATALOGO.md` (secção «Por verificar», se algum ficar de fora)

Para cada perfume da lista aprovada (desenho §7, masculinos), por esta ordem:

- [ ] **Step 1: Ler a fonte.** Página oficial da marca para Portugal; se não existir ou não se ler, a da UE ou de outro país; se nenhuma der notas ou tamanhos, uma perfumaria portuguesa (§5.2). Guardar o URL lido e a data.
- [ ] **Step 2: Registar só o que a fonte diz:** notas (com as camadas da marca, ou `semPiramide`), tamanhos em ml e formato, família se a marca a disser, ano e perfumista se publicados. Notas novas entram em `notas.json` com a categoria (`acordeId`) segundo `docs/CATALOGO.md`; nomes das notas em PT-PT.
- [ ] **Step 3: Escrever o resumo** (2–3 frases nossas) e, se a marca não disser a família, atribuí-la pela regra, com fonte `classificacao_propria` a apontar para a secção das famílias de `docs/CATALOGO.md` no GitHub.
- [ ] **Step 4: Ids:** marca `dior`, linha `sauvage`, perfume `dior-sauvage-edt`, variante `dior-sauvage-edt-100` (`-recarga-300` quando aplicável). Concentrações diferentes da mesma linha são perfumes diferentes.
- [ ] **Step 5:** `npm run dados:validar` → `✓ Dados válidos (N perfumes)` depois de cada perfume ou pequeno grupo.
- [ ] **Step 6:** Um perfume que não se consiga verificar não é criado: fica em «Por verificar» em `docs/CATALOGO.md`, com o motivo.
- [ ] **Step 7:** `npm test` e `npm run build` → passam. **Commit** `Catálogo: perfumes masculinos verificados`.

### Task 9: Catálogo — femininos

Igual à Tarefa 8 para os femininos do desenho §7. **Commit** `Catálogo: perfumes femininos verificados`.

### Task 10: Catálogo — unissexo e fecho

Igual à Tarefa 8 para os unissexo do desenho §7, e depois:

- [ ] Atualizar `README.md` (Fase 2 concluída, ligação para `docs/CATALOGO.md`) e `docs/OPERACAO.md` (onde estão as regras do catálogo).
- [ ] `npm run dados:validar`, `npm test`, `npm run tipos`, `npm run e2e` → passam.
- [ ] **Commit** `Catálogo: perfumes unissexo verificados; documentação da Fase 2`.

## Verificação final

- `npm run dados:validar` → `✓ Dados válidos (N perfumes)`, com N = perfumes verificados (até 60).
- `npm test`, `npm run tipos`, `npm run e2e` → sem falhas.
- Revisão manual no iPhone (largura 390) e no Mac (1280) de Explorar e de três fichas: uma com pirâmide, uma só com notas principais, uma com fonte de retalhista ou classificação própria.
- Depois do envio para `main`: a CI passa e o site publicado mostra os perfumes.
