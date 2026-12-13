# Fase 1 — Fundação: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** uma PWA instalável, vazia mas completa na estrutura. Tem navegação, tema claro e escuro, contrato de dados validado, carregamento offline com data e publicação automática no GitHub Pages.

**Arquitetura:** SPA Vite + React + TypeScript em `app/`, lógica pura em `core/` e tarefas Node em `scripts/`. A fonte de verdade são os ficheiros JSON em `dados/`, validados com Zod. Um script gera `catalogo.json`, que a app lê, guarda no IndexedDB com a data em que o obteve e usa sem rede. O GitHub Actions valida, testa, constrói e publica no Pages.

**Stack:** Node 22, TypeScript (strict), Vite, React 19, React Router (hash), Tailwind CSS 4, Zod 4, idb, vite-plugin-pwa (Workbox), Vitest + Testing Library + fake-indexeddb, Playwright 1.63.0, tsx, @fontsource/cormorant-garamond.

**Spec:** `docs/ARQUITETURA.md` (em vigor) e `docs/FASE-0.md` (secções 3.1, 7.3, 9 e 10, quando não contrariadas pela arquitetura).

## Restrições globais

- Todo o texto visível em **português europeu** (AO90). Moeda: EUR. Datas no fuso `Europe/Lisbon`.
- **Nenhum dado fictício apresentado como real.** Os ficheiros em `dados/` começam vazios. Dados de exemplo só existem dentro dos testes.
- Não há login, segredos nem dados pessoais no repositório. O único `localStorage` é a preferência de tema (`pa.tema`).
- Caminho base do site: `/perfume-advisor/`. Endereço: `https://tiagojvlourenco.github.io/perfume-advisor/`.
- Rotas por *hash* (`#/explorar`), para funcionarem no GitHub Pages e offline.
- Paleta (ARQUITETURA/FASE-0 §9.1):
  - claro: fundo `#FAF8F4`, texto `#141414`, areia `#E9E2D6`, bege `#CDBFA9`, dourado `#A8874F`;
  - escuro: fundo `#0F0F0E`, superfície `#1A1917`, texto `#F2EEE7`, dourado `#A8874F`.
- Tipografia: Cormorant Garamond (500, 600), alojada na app, para títulos e nomes; fonte do sistema para o resto.
- Animações de 150 a 250 ms, desligadas com `prefers-reduced-motion`.
- Atualização da app em modo *prompt*: «Nova versão disponível» + «Atualizar». Nunca recarrega sozinha.
- O Service Worker não guarda os ficheiros de `dados/` em cache. Os dados offline vivem no IndexedDB, com a data em que foram obtidos.
- Valores em dinheiro guardados em **cêntimos inteiros** (`precoCentimos`).
- Dependências: só as da Stack. Sem bibliotecas de ícones ou de componentes; os ícones são SVG próprios.
- Playwright fixo em **1.63.0**, a versão já instalada neste ambiente (browsers em `/opt/pw-browsers`). No CI, os browsers instalam-se com `npx playwright install --with-deps chromium webkit`.

## Riscos a cobrir

1. **Abrir ou recarregar diretamente um ecrã interno** (`…/perfume-advisor/#/colecao`) tem de mostrar esse ecrã, sem 404 → teste E2E na Tarefa 7.
2. **Primeira abertura sem rede e sem nada guardado** tem de mostrar «Ainda não há dados guardados neste aparelho…», nunca um ecrã em branco → teste na Tarefa 5.
3. **Ficheiro publicado inválido, corrompido ou com versão diferente** não pode apagar a cópia boa: a app continua com os últimos dados válidos e mostra a data deles → teste na Tarefa 5.
4. **Tema:** com «Automático» e o sistema em modo escuro, a app fica escura e acompanha a mudança do sistema em tempo real. A escolha manual persiste ao recarregar, sem clarão do tema errado → testes nas Tarefas 2 e 7.
5. **iPhone com notch e barra de gestos:** a barra inferior e o cabeçalho respeitam as zonas seguras, e o último elemento do conteúdo não fica tapado pela barra inferior → teste E2E na Tarefa 7.

---

## Estrutura de ficheiros

```
package.json, tsconfig.json, vite.config.ts, vitest.config.ts, playwright.config.ts, .gitignore
app/index.html                       HTML, meta iOS, script de tema antes da pintura
app/public/icones/, app/public/arranque/   ícones e ecrãs de arranque gerados (commitados)
app/public/dados/catalogo.json       GERADO (ignorado pelo git)
app/src/main.tsx                     arranque: tema, router, providers
app/src/estilos.css                  Tailwind + tokens (@theme) + fontes
app/src/tema.ts                      preferência e aplicação do tema
app/src/rotas.tsx                    definição das rotas (hash)
app/src/navegacao.ts                 lista das 5 secções principais
app/src/componentes/Estrutura.tsx    cabeçalho, barra lateral (≥ md), barra inferior (< md)
app/src/componentes/Icones.tsx       ícones SVG
app/src/componentes/EstadoVazio.tsx  bloco de estado vazio reutilizável
app/src/componentes/FaixaLigacao.tsx faixa «Sem ligação — dados de …»
app/src/componentes/AvisoNovaVersao.tsx
app/src/ecras/{Inicio,Explorar,Comparar,Favoritos,Colecao,Consultor,Definicoes}.tsx
app/src/dados/armazem.ts             IndexedDB (idb)
app/src/dados/repositorio.ts         carregarCatalogo()
app/src/dados/ContextoCatalogo.tsx   provider + useCatalogo()
core/formatacao.ts                   datas pt-PT
core/dados/ean.ts                    dígito de controlo EAN
core/dados/esquemas.ts               esquemas Zod e tipos
core/dados/integridade.ts            verificações entre ficheiros
core/dados/catalogo.ts               construirCatalogo()
scripts/lib/ler-dados.ts             leitura de dados/
scripts/validar-dados.ts, scripts/construir-dados.ts, scripts/gerar-icones.ts
dados/…                              ficheiros vazios válidos
e2e/*.spec.ts                        testes Playwright
.github/workflows/publicar.yml
docs/OPERACAO.md
```

---

### Task 1 (Tarefa 1): Projeto base

**Ficheiros:** criar `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `app/index.html`, `app/src/main.tsx`, `app/src/App.tsx` (temporário), `app/src/estilos.css`, `app/src/App.test.tsx`.

**Interfaces:**
- Produz:
  - alias `@core/*` → `core/*` em Vite, Vitest e TS;
  - Vite com `root: 'app'`, `base: '/perfume-advisor/'`, `build.outDir: '../dist'`, `emptyOutDir: true`;
  - Vitest com `root: '.'`, `include: ['core/**/*.test.ts', 'scripts/**/*.test.ts', 'app/src/**/*.test.{ts,tsx}']`, ambiente `node` por omissão; os testes de UI levam `// @vitest-environment jsdom`.
- Scripts npm: `dev`, `build`, `preview`, `test`, `tipos` (`tsc --noEmit`), `e2e`. Os scripts `dados:*` entram na Tarefa 4.

- [ ] **Passo 1:** `npm init`. Instalar as dependências de execução (react, react-dom, react-router, zod, idb) e de desenvolvimento (vite, @vitejs/plugin-react, typescript, @types/react, @types/react-dom, @types/node, tailwindcss, @tailwindcss/vite, vitest, jsdom, @testing-library/react, @testing-library/jest-dom, @testing-library/user-event, fake-indexeddb, tsx, `@playwright/test@1.63.0`, vite-plugin-pwa, @fontsource/cormorant-garamond).
- [ ] **Passo 2: teste que falha.** `App.test.tsx` → `it('mostra o nome da app')`: render `<App/>` e `expect(screen.getByText('Perfume Advisor')).toBeInTheDocument()`.
- [ ] **Passo 3:** `npx vitest run app/src/App.test.tsx` → FAIL (módulo inexistente).
- [ ] **Passo 4:** criar a configuração e o `App` mínimo. `index.html` com `lang="pt-PT"`, `viewport` com `viewport-fit=cover` e `<title>Perfume Advisor</title>`.
- [ ] **Passo 5:** `npm test` passa; `npm run tipos` sem erros; `npm run build` gera `dist/index.html`.
- [ ] **Passo 6:** commit «Projeto base: Vite, React, TypeScript, Tailwind e Vitest».

### Task 2 (Tarefa 2): Tokens de design, tipografia e tema

**Ficheiros:**
- Criar: `core/formatacao.ts` + teste, `app/src/tema.ts` + teste.
- Modificar: `app/src/estilos.css`, `app/index.html`.

**Interfaces:**
- Produz:
  - `type PreferenciaTema = 'automatico' | 'claro' | 'escuro'`
  - `resolverTema(p: PreferenciaTema, sistemaEscuro: boolean): 'claro' | 'escuro'`
  - `lerPreferenciaTema(): PreferenciaTema` (lê `localStorage['pa.tema']`; valor inválido ou ausente → `'automatico'`)
  - `guardarPreferenciaTema(p: PreferenciaTema): void`
  - `aplicarTema(t: 'claro' | 'escuro'): void` (define `document.documentElement.dataset.tema` e o `content` de `meta[name=theme-color]`)
  - `iniciarTema(): () => void` (aplica o tema e acompanha `prefers-color-scheme`; devolve a função que para de acompanhar)
  - `formatarDataHora(iso: string): string` → `'13/12 às 09:12'`, em `Europe/Lisbon`
  - `formatarData(iso: string): string` → `'13/12/2026'`
  - Classes Tailwind com os tokens: `bg-fundo`, `bg-superficie`, `text-texto`, `text-texto-suave`, `border-linha`, `text-dourado`, `bg-areia`; `font-titulo` (Cormorant Garamond) e `font-texto` (sistema). Variante `dark:` ligada a `[data-tema=escuro]`.

- [ ] **Passo 1: testes que falham.**
  - `resolverTema('automatico', true) === 'escuro'`, `resolverTema('automatico', false) === 'claro'`, `resolverTema('claro', true) === 'claro'`, `resolverTema('escuro', false) === 'escuro'`.
  - `lerPreferenciaTema()` devolve `'automatico'` com `localStorage['pa.tema'] = 'roxo'`; devolve `'escuro'` depois de `guardarPreferenciaTema('escuro')`.
  - `aplicarTema('escuro')` → `document.documentElement.dataset.tema === 'escuro'`.
  - `iniciarTema()` com preferência `'automatico'`: quando `matchMedia` muda para escuro, o `dataset.tema` passa a `'escuro'` (usar um *mock* de `matchMedia` com `addEventListener('change')`).
  - `formatarDataHora('2026-12-13T09:12:00Z') === '13/12 às 09:12'` (inverno: UTC+0) e `formatarDataHora('2026-07-01T08:05:00Z') === '01/07 às 09:05'` (verão: UTC+1); `formatarData('2026-12-13T23:30:00Z') === '13/12/2026'`.
- [ ] **Passo 2:** correr → FAIL.
- [ ] **Passo 3:** implementar.
  - `estilos.css`: `@import 'tailwindcss'`; fontes do `@fontsource`; `@theme` com as cores da paleta como variáveis CSS que mudam com `[data-tema=escuro]`; `@custom-variant dark (&:where([data-tema=escuro], [data-tema=escuro] *))`; `prefers-reduced-motion`.
  - `index.html`: script inline, antes do CSS, que lê `pa.tema` e `matchMedia` e define `data-tema`, para evitar o clarão; dois `meta theme-color`.
- [ ] **Passo 4:** `npm test` passa.
- [ ] **Passo 5:** commit «Tema claro e escuro, tokens de design e formatação de datas».

### Task 3 (Tarefa 3): Navegação e estrutura dos ecrãs

**Ficheiros:**
- Criar: `app/src/navegacao.ts`, `app/src/rotas.tsx`, `app/src/componentes/{Estrutura,Icones,EstadoVazio}.tsx`, `app/src/ecras/*.tsx`, `app/src/componentes/Estrutura.test.tsx`, `app/src/ecras/Definicoes.test.tsx`.
- Modificar: `app/src/main.tsx`. Remover `App.tsx` e o seu teste; o teste do nome passa para `Estrutura.test.tsx`.

**Interfaces:**
- Consome: `tema.ts` (Tarefa 2).
- Produz:
  - `SECOES: ReadonlyArray<{ rota: string; rotulo: string; icone: NomeIcone }>`, por esta ordem: `/` Início, `/explorar` Explorar, `/comparar` Comparar, `/favoritos` Favoritos, `/colecao` Coleção;
  - `criarRouter(): ReturnType<typeof createHashRouter>`, com as rotas das secções + `/consultor` + `/definicoes`; rota desconhecida → ecrã «Página não encontrada» com ligação para o Início;
  - `<Estrutura>` com o cabeçalho (título «Perfume Advisor» em `font-titulo`, botão «✦ Consultor» → `/consultor`, botão de definições → `/definicoes`), um `<nav aria-label="Secções principais">` e o `<main>`;
  - em ecrãs `< md` a barra fica fixa em baixo, com `padding-bottom: env(safe-area-inset-bottom)`, e o `<main>` tem espaço inferior suficiente; em `≥ md` passa a barra lateral; o cabeçalho usa `env(safe-area-inset-top)`;
  - `<EstadoVazio titulo texto />`.
- Texto dos ecrãs (estados vazios honestos):
  - Início: «Ainda não há perfumes no catálogo.» Explorar: «A pesquisa e os filtros chegam com o catálogo.» Comparar: «A comparação de preços chega com as primeiras lojas.» Favoritos: «Ainda não tens favoritos.» Coleção: «A tua coleção está vazia.» Consultor: «O consultor chega quando houver catálogo.»
  - Definições: o título «Definições» e o grupo «Tema» com três opções (`radio`): «Automático», «Claro», «Escuro».

- [ ] **Passo 1: testes que falham.**
  - `Estrutura.test.tsx`, com `createMemoryRouter`:
    - `it('mostra as cinco secções pela ordem certa')`: os textos dos links dentro de `getByRole('navigation', { name: 'Secções principais' })` são `['Início','Explorar','Comparar','Favoritos','Coleção']`;
    - `it('abre a secção escolhida')`: clicar «Coleção» → `getByRole('heading', { name: 'Coleção' })`;
    - `it('marca a secção atual')`: o link ativo tem `aria-current="page"`;
    - `it('abre o consultor a partir do cabeçalho')`;
    - `it('mostra página não encontrada numa rota desconhecida')`.
  - `Definicoes.test.tsx` → `it('muda e guarda o tema')`: escolher «Escuro» → `dataset.tema === 'escuro'` e `localStorage['pa.tema'] === 'escuro'`; escolher «Automático» com o sistema claro → `'claro'`.
- [ ] **Passo 2:** correr → FAIL.
- [ ] **Passo 3:** implementar. Ícones SVG de traço fino, 24 px, `aria-hidden`; transições de 200 ms.
- [ ] **Passo 4:** `npm test` passa.
- [ ] **Passo 5:** commit «Navegação principal e ecrãs com estados vazios».

### Task 4 (Tarefa 4): Contrato de dados e validação

**Ficheiros:**
- Criar: `core/dados/{ean,esquemas,integridade,catalogo}.ts` + testes, `scripts/lib/ler-dados.ts` + teste, `scripts/validar-dados.ts`, `scripts/construir-dados.ts`.
- Criar os dados iniciais: `dados/catalogo/{marcas,linhas,familias,acordes,notas}.json` (`[]`), `dados/catalogo/perfumes/.gitkeep`, `dados/lojas.json` (`[]`), `dados/ofertas.json` (`[]`), `dados/precos/atual.json` (`[]`), `dados/precos/manuais.json` (`[]`).
- Modificar: `package.json` (`dados:validar`, `dados:construir`; `dev` e `build` correm primeiro o construir e o `build` corre também o validar), `.gitignore` (`app/public/dados/`).

**Interfaces:**
- Produz:
  - `eanValido(codigo: string): boolean`: só dígitos, 8 ou 13, com dígito de controlo correto.
  - Esquemas e tipos (nomes = tipo + `Esquema`, p. ex. `PerfumeEsquema`, `type Perfume`):
    - `Id`: `/^[a-z0-9]+(-[a-z0-9]+)*$/`.
    - `Fonte { url: URL; consultadaEm: 'AAAA-MM-DD'; tipo: 'marca_oficial'|'retalhista'|'api_terceiros'|'avaliacao_pessoal'|'outra' }`.
    - `Marca { id; nome; pais?; site? }`, `Linha { id; marcaId; nome }`, `Familia { id; nome; descricao? }`, `Acorde { id; nome }`, `Nota { id; nome; acordeId; sinonimos: string[] }`.
    - `Variante { id; volumeMl: número > 0 e ≤ 1000; formato: 'normal'|'recarga'|'recarregavel'|'coffret'|'tester'|'miniatura'; ean?: string válido por eanValido; fonte: Fonte }`.
    - `Perfume { id; marcaId; linhaId?; nome; concentracao: 'extrait_de_parfum'|'parfum'|'eau_de_parfum'|'eau_de_toilette'|'eau_de_cologne'|'eau_fraiche'|'outra'; genero: 'masculino'|'feminino'|'unissexo'; estado: 'rascunho'|'verificado'; descricao?: { texto; fonte }; familia?: { id; fonte }; anoLancamento?: { valor: inteiro 1900–2100; fonte }; perfumistas?: { nomes: string[]; fonte }; notas?: { saida: Id[]; coracao: Id[]; fundo: Id[]; semPiramide: Id[]; fonte }; variantes: Variante[] }`. Regra: `estado === 'verificado'` exige `descricao` e `notas` com pelo menos uma nota.
    - `Loja { id; nome; site; pais: 'PT'; moeda: 'EUR'; conector: 'manual'|'pagina_produto'; ativa: boolean; termos?: { url; revistosEm: 'AAAA-MM-DD'; resumo }; intervaloHoras (omissão 24); atrasoMinimoSegundos (omissão 20); pausadaAte?: ISO; notaPortes? }`. Regra: `conector === 'pagina_produto' && ativa` exige `termos`.
    - `Oferta { id; varianteId; lojaId; url; origem: 'automatica'|'manual'; confirmadaPor?: 'ean'|'manual' }`.
    - `EstadoOferta { ofertaId; precoCentimos?: inteiro > 0; precoAnteriorCentimos?; disponibilidade: 'disponivel'|'esgotado'|'desconhecido'; ultimaTentativaEm?: ISO; ultimaVerificacaoOkEm?: ISO; ultimoEstado?: 'ok'|'erro_http'|'bloqueado'|'erro_leitura'|'variante_nao_confirmada'|'anomalia'; ultimoErro? }`.
    - `PrecoManual { ofertaId; precoCentimos: inteiro > 0; disponibilidade; registadoEm: ISO; nota? }`.
  - `type DadosFonte = { marcas; linhas; familias; acordes; notas; perfumes: Array<{ ficheiro: string; perfume: Perfume }>; lojas; ofertas; precosAtuais: EstadoOferta[]; precosManuais: PrecoManual[] }`.
  - `type Problema = { ficheiro: string; mensagem: string }`.
  - `verificarIntegridade(d: DadosFonte): Problema[]` verifica:
    - ids repetidos em cada coleção, e ids de variantes repetidos em todo o catálogo;
    - referências inexistentes: linha→marca, nota→acorde, perfume→marca/linha/família/notas, oferta→variante/loja, preços→oferta;
    - linha de outra marca;
    - par (loja, variante) repetido nas ofertas;
    - EAN repetido;
    - ficheiro do perfume fora de `perfumes/<marcaId>/<id>.json`.
  - `lerDados(dir: string): Promise<{ dados?: DadosFonte; problemas: Problema[] }>`: lê e valida cada ficheiro com Zod; as mensagens indicam o ficheiro e o caminho do campo.
  - `const VERSAO_CATALOGO = 1`; `type CatalogoPublicado = { versao: 1; geradoEm: ISO; marcas; linhas; familias; acordes; notas; perfumes: Perfume[]; lojas; ofertas; precosAtuais; precosManuais }`, com `CatalogoPublicadoEsquema`.
  - `construirCatalogo(d: DadosFonte, agora: Date): CatalogoPublicado`: publica **só perfumes `verificado`**, e só as ofertas e os preços das variantes desses perfumes.
  - CLI `validar-dados`: lê `dados/`, imprime cada problema como `✗ <ficheiro>: <mensagem>` e sai com código 1 se houver problemas; sem problemas imprime `✓ Dados válidos (N perfumes)`.
  - CLI `construir-dados`: valida e escreve `app/public/dados/catalogo.json`.
- Mensagens em português, por exemplo: `«ean» 3348901250152 tem o dígito de controlo errado`, `marca «dior» não existe`, `id «dior-sauvage-edp» repetido`.

- [ ] **Passo 1: testes que falham.** Todos com dados de teste em fixtures dentro dos testes.
  - `ean.test.ts`: `eanValido('3348901250153') === true` (EAN real, lido na Douglas); `'3348901250152'` → false; `'96385074'` → true (EAN-8); `'12345'`, `'abc'` e `''` → false.
  - `esquemas.test.ts`: um perfume `verificado` sem `notas` → falha; um perfume `rascunho` sem descrição → passa; `volumeMl: 0` → falha; uma loja `pagina_produto` ativa sem `termos` → falha; `precoCentimos: 12.5` → falha.
  - `integridade.test.ts`: um caso por regra da lista acima, mais um caso limpo → `[]`.
  - `catalogo.test.ts`: os rascunhos ficam fora; a oferta de uma variante de um rascunho fica fora; `geradoEm === agora.toISOString()`; o resultado passa em `CatalogoPublicadoEsquema`.
  - `ler-dados.test.ts`, com uma pasta temporária:
    - JSON mal formado → problema com o nome do ficheiro;
    - perfume na pasta errada → problema;
    - pasta com os ficheiros vazios do repositório → `problemas: []` e 0 perfumes.
- [ ] **Passo 2:** correr → FAIL.
- [ ] **Passo 3:** implementar. Esquemas com `z.object(...).strict()`, para apanhar campos com erros de escrita.
- [ ] **Passo 4:** `npm test` passa; `npm run dados:validar` imprime `✓ Dados válidos (0 perfumes)`; `npm run dados:construir` cria o `catalogo.json`.
- [ ] **Passo 5:** commit «Contrato de dados: esquemas, integridade e catálogo publicado».

### Task 5 (Tarefa 5): Carregamento dos dados com cópia offline

**Ficheiros:**
- Criar: `app/src/dados/{armazem,repositorio}.ts` + `repositorio.test.ts`, `app/src/dados/ContextoCatalogo.tsx`, `app/src/componentes/FaixaLigacao.tsx` + teste.
- Modificar: `main.tsx` (provider), `Estrutura.tsx` (faixa), `ecras/Inicio.tsx` (número de perfumes).

**Interfaces:**
- Consome: `CatalogoPublicadoEsquema` e `VERSAO_CATALOGO` (Tarefa 4); `formatarDataHora` (Tarefa 2).
- Produz:
  - `interface Armazem { ler(): Promise<CopiaLocal | undefined>; guardar(c: CopiaLocal): Promise<void> }`, com `type CopiaLocal = { catalogo: CatalogoPublicado; obtidoEm: string }`;
  - `criarArmazemIndexedDB(): Armazem`: base `perfume-advisor`, *store* `copias`, chave `catalogo`;
  - `type ResultadoCarga = { origem: 'rede'; catalogo; obtidoEm } | { origem: 'copia'; catalogo; obtidoEm; motivo: 'sem_ligacao' | 'dados_invalidos' } | { origem: 'nenhuma'; motivo: 'sem_ligacao' | 'dados_invalidos' }`;
  - `carregarCatalogo(opts: { url: string; armazem: Armazem; buscar?: typeof fetch; agora?: () => Date }): Promise<ResultadoCarga>`: pede o ficheiro com `cache: 'no-store'` e valida com `CatalogoPublicadoEsquema` (uma `versao` diferente conta como inválido). Se for válido, guarda a cópia e devolve `'rede'`. Se não, devolve a cópia guardada sem a alterar ou, sem cópia, `'nenhuma'`;
  - `<ProvedorCatalogo>` e `useCatalogo(): { estado: 'a_carregar' } | ResultadoCarga`, que volta a tentar no evento `online`;
  - `<FaixaLigacao>` mostra:
    - `origem: 'copia'` e `sem_ligacao`: «Sem ligação — dados de 13/12 às 09:12»;
    - `dados_invalidos`: «Não foi possível atualizar os dados — a mostrar os de 13/12 às 09:12»;
    - `'nenhuma'`: o ecrã «Ainda não há dados guardados neste aparelho. Liga-te à internet para os obter.»

- [ ] **Passo 1: testes que falham** (`repositorio.test.ts` com `fake-indexeddb/auto` e `buscar` simulado; `FaixaLigacao.test.tsx`):
  - `it('guarda a cópia quando a rede responde')` → `origem 'rede'` e `armazem.ler()` devolve o catálogo com `obtidoEm` = agora.
  - `it('usa a cópia sem rede')`: `buscar` rejeita → `origem 'copia'`, `motivo 'sem_ligacao'`, `obtidoEm` da cópia anterior.
  - `it('não substitui a cópia por dados inválidos')`: JSON com `versao: 2` → `motivo 'dados_invalidos'` e a cópia guardada fica igual.
  - `it('primeira abertura sem rede')` → `origem 'nenhuma'`.
  - `it('resposta HTTP 404 conta como sem ligação')`.
  - `FaixaLigacao`: mostra o texto exato com a data formatada em cada caso; não mostra nada com `origem 'rede'`.
- [ ] **Passo 2:** correr → FAIL.
- [ ] **Passo 3:** implementar. No Início: «N perfumes no catálogo», ou o estado vazio da Tarefa 3 quando N = 0.
- [ ] **Passo 4:** `npm test` passa.
- [ ] **Passo 5:** commit «Carregamento do catálogo com cópia offline e faixa de estado».

### Task 6 (Tarefa 6): PWA — manifest, ícones, ecrãs de arranque e atualização controlada

**Ficheiros:**
- Criar: `scripts/gerar-icones.ts`, `app/public/icones/*` e `app/public/arranque/*` (gerados e commitados), `app/src/componentes/AvisoNovaVersao.tsx` + teste.
- Modificar: `vite.config.ts`, `app/index.html`, `Estrutura.tsx`.

**Interfaces:**
- Manifest (VitePWA): `name: 'Perfume Advisor'`, `short_name: 'Perfumes'`, `lang: 'pt-PT'`, `start_url` e `scope: '/perfume-advisor/'`, `display: 'standalone'`, `background_color` e `theme_color: '#FAF8F4'`. Ícones `icone-192.png`, `icone-512.png` e `icone-512-maskable.png` (`purpose: 'maskable'`).
- Workbox:
  - `registerType: 'prompt'`;
  - `globPatterns: ['**/*.{js,css,html,woff2,svg,png,webmanifest}']`;
  - `globIgnores: ['dados/**', 'arranque/**']`;
  - `navigateFallback: 'index.html'`.
- `index.html`:
  - `apple-touch-icon` de 180 px;
  - `apple-mobile-web-app-capable` e `apple-mobile-web-app-title` «Perfumes»;
  - `apple-mobile-web-app-status-bar-style` = `default`;
  - um `apple-touch-startup-image` por ecrã da lista abaixo, nas versões clara e escura, com `prefers-color-scheme` no `media`.
- Ecrãs (largura CSS, altura CSS, escala), a mesma lista da Evolve: (440,956,3) (402,874,3) (430,932,3) (393,852,3) (428,926,3) (390,844,3) (375,812,3) (414,896,3) (414,896,2) (414,736,3) (375,667,2) (320,568,2). Ficheiros `arranque/{claro,escuro}-<L>x<A>.png` em píxeis reais.
- Desenho:
  - **ícone:** fundo `#141414`, um «P» em Cormorant Garamond 600 cor `#F2EEE7` e um traço horizontal fino dourado `#A8874F` por baixo, dentro da zona segura de 80% (para o *maskable*);
  - **arranque:** fundo do tema (`#FAF8F4` ou `#0F0F0E`) e «Perfume Advisor» centrado em Cormorant Garamond 500, na cor de texto do tema.
- `scripts/gerar-icones.ts`: desenha uma página HTML com o Chromium do Playwright (a fonte vem do `@fontsource`) e tira capturas em PNG em cada tamanho.
- `<AvisoNovaVersao>`: usa `useRegisterSW` de `virtual:pwa-register/react`. Com `needRefresh`, mostra «Nova versão disponível» e o botão «Atualizar», que chama `updateServiceWorker(true)`, e o botão «Agora não». Nunca atualiza sozinho.

- [ ] **Passo 1: teste que falha.** `AvisoNovaVersao.test.tsx`, com um *mock* de `virtual:pwa-register/react`:
  - com `needRefresh = true` mostra o texto e o botão;
  - clicar «Atualizar» chama `updateServiceWorker(true)`;
  - com `needRefresh = false` não mostra nada.
- [ ] **Passo 2:** correr → FAIL.
- [ ] **Passo 3:** implementar. Correr `npm run icones` e confirmar visualmente uma captura do ícone e uma do arranque.
- [ ] **Passo 4:** `npm test` passa. `npm run build` gera `dist/manifest.webmanifest` e `dist/sw.js`, e `dist/sw.js` não refere `dados/catalogo.json`.
- [ ] **Passo 5:** commit «PWA: manifest, ícones, ecrãs de arranque e aviso de nova versão».

### Task 7 (Tarefa 7): Testes E2E, publicação no GitHub Pages e documentação

**Ficheiros:**
- Criar: `playwright.config.ts`, `e2e/{navegacao,tema,offline,pwa}.spec.ts`, `.github/workflows/publicar.yml`, `docs/OPERACAO.md`.
- Modificar: `README.md`.

**Interfaces:**
- Playwright:
  - `webServer: npm run build && npx vite preview --port 4173 --strictPort` e `baseURL: http://localhost:4173/perfume-advisor/`;
  - projetos: `chromium` (Desktop Chrome, 1280×800), `iphone` (`devices['iPhone 13']` com o browser Chromium) e `webkit` (Desktop Safari). O projeto `webkit` só corre com `CI=true`, porque este ambiente não tem o WebKit;
  - `trace: 'off'`.
- Workflow `publicar.yml`:
  - **eventos:** `push` em `main`, `pull_request` e `workflow_dispatch`;
  - **job `verificar`:** checkout, Node 22 com cache npm, `npm ci`, `npm run dados:validar`, `npm run tipos`, `npm test`, `npx playwright install --with-deps chromium webkit`, `npm run e2e`; em `push` para `main`, `actions/upload-pages-artifact` com `dist`;
  - **job `publicar`:** `needs: verificar`; só em `push` para `main`; `environment: github-pages`; `permissions: pages: write, id-token: write`; `actions/deploy-pages`;
  - `concurrency: { group: pages, cancel-in-progress: false }`; permissões por omissão `contents: read`.

- [ ] **Passo 1: testes E2E.**
  - `navegacao.spec.ts`:
    - `it('abre cada secção pela barra')` em `chromium` e `iphone`;
    - `it('abre diretamente #/colecao')` (risco 1);
    - `it('em iPhone, barra em baixo e lateral escondida; em computador, o contrário')`;
    - `it('o último elemento do conteúdo não fica tapado pela barra inferior')`: no `iphone`, depois de `scrollIntoView` do último filho do `<main>`, o seu `boundingBox().y + height` ≤ `boundingBox().y` da `nav` (risco 5).
  - `tema.spec.ts`:
    - com `colorScheme: 'dark'` e sem preferência → `html[data-tema=escuro]`;
    - escolher «Claro» nas Definições e recarregar → `data-tema=claro` logo no primeiro `DOMContentLoaded` (risco 4).
  - `offline.spec.ts` (só `chromium`):
    - primeira visita e espera pelo Service Worker a controlar a página; `context.setOffline(true)`; recarregar → o cabeçalho aparece e a faixa contém «Sem ligação — dados de» (risco 2 coberto em unitário; este cobre o caminho real).
  - `pwa.spec.ts`:
    - o `manifest.webmanifest` tem `name`, `scope`, `display` e os 3 ícones, e cada ícone responde 200;
    - existe o `link[rel=apple-touch-icon]`;
    - o primeiro `apple-touch-startup-image` responde 200.
- [ ] **Passo 2:** `npm run e2e` → passa em `chromium` e `iphone`.
- [ ] **Passo 3:** escrever o workflow e a documentação.
  - `docs/OPERACAO.md`:
    - comandos locais;
    - como adicionar dados (ainda sem catálogo);
    - o que o workflow faz;
    - **os 2 passos manuais únicos:** tornar o repositório público e escolher «GitHub Actions» em Settings → Pages → Source;
    - como instalar no iPhone (Safari → Partilhar → Adicionar ao ecrã principal).
  - `README.md`: estado (Fase 1 concluída) e ligação para `OPERACAO.md`.
- [ ] **Passo 4:** `npm run tipos && npm test && npm run e2e` passam.
- [ ] **Passo 5:** commit «Testes E2E, publicação no GitHub Pages e documentação de operação»; push para `main` e verificar no GitHub que o job `verificar` passa. O job `publicar` só passa depois dos 2 passos manuais.

---

## Fora desta fase

- Catálogo real e Scento (Fase 2).
- Recolha de preços e Cloudflare (Fase 3).
- Motores de recomendação (Fase 4).
- Favoritos, coleção, exportação e alertas (Fase 5).
- Testes no iPhone real: lista de verificação manual no fim desta fase, feita contigo.
