# Perfume Advisor — Arquitetura (versão «só GitHub»)

> Decidida a 13/12/2026. Substitui as secções 1, 2, 3, 6, 7, 10, 11 e 12 de [FASE-0.md](FASE-0.md), que descreviam a proposta inicial com Supabase.
> As restantes secções da Fase 0 continuam válidas, com as adaptações indicadas aqui: fontes de dados (4), lojas e regras de comparação (5), motores (8), design (9) e riscos (13).

---

## 1. Resumo

- **Tudo no GitHub:** código, dados e site. Não há base de dados nem servidor próprios. **Custo: 0 €.**
- **O repositório e o site são públicos.** É a condição do GitHub Pages no plano gratuito ([documentação do GitHub](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)). No repositório só entram dados públicos por natureza: catálogo, lojas e preços.
- **Os teus dados pessoais ficam só no aparelho:** favoritos, coleção, avaliações, preferências e alertas. Podes exportá-los e importá-los num ficheiro. A sincronização entre o iPhone e o Mac fica para depois (secção 10).
- **Os preços são recolhidos automaticamente todos os dias** por uma tarefa agendada no Cloudflare Workers, que grava os resultados no repositório (secção 6).

---

## 2. Componentes

```
┌──────────────── iPhone / Mac (Safari, Chrome) ────────────────┐
│ PWA (React + TypeScript)                                      │
│   ecrãs ── core/ (pesquisa, frescura, recomendação,           │
│            semelhança, consultor): tudo corre no aparelho     │
│   IndexedDB: cópia offline dos dados publicados (com data)    │
│              + dados pessoais (só neste aparelho)             │
│   Service Worker: casca da app, imagens, «Nova versão»        │
└───────────────▲───────────────────────────────────────────────┘
                │ lê ficheiros JSON estáticos
┌───────────────┴──────────── GitHub ───────────────────────────┐
│ GitHub Pages: site + dados publicados                         │
│ Repositório (público)                                         │
│   app/  core/  scripts/  dados/ (fonte de verdade)            │
│ GitHub Actions (a cada alteração em main):                    │
│   validar dados → testes → construir → publicar no Pages      │
└───────────────▲───────────────────────────────────────────────┘
                │ grava alterações em dados/ (commit)
┌───────────────┴───────────────────────────────────────────────┐
│ Tarefa diária de recolha: Cloudflare Workers (§6)             │
│   lojas: só páginas de produto registadas, termos revistos    │
│   IPMA: previsão diária                                       │
└───────────────────────────────────────────────────────────────┘
```

**Fluxos**
1. **Abrir a app:** o Service Worker serve a casca. O IndexedDB mostra logo os últimos dados guardados, com a data. Com rede, a app vai buscar os ficheiros publicados e atualiza a cópia local.
2. **Pesquisa, filtros e recomendações:** correm no aparelho, também sem rede.
3. **Recolha diária:** a tarefa verifica as ofertas devidas e grava os resultados em `dados/`. Essa alteração faz o GitHub validar e publicar o site.
4. **Gestão** (adicionar ou corrigir perfumes, lojas e ligações): faz-se por alterações no repositório, por ti no GitHub ou por mim. A validação automática impede que dados inválidos sejam publicados.

---

## 3. Stack

| Camada | Escolha | Nota |
|---|---|---|
| Linguagem | TypeScript (modo estrito) | O mesmo código na app e nas tarefas |
| UI | React + React Router | |
| Build | Vite | Caminho base `/perfume-advisor/` (endereço do Pages) |
| Estilos | Tailwind CSS com *design tokens* próprios | Modo claro e escuro |
| Dados locais | IndexedDB (`idb`) | Cópia offline e dados pessoais |
| PWA | `vite-plugin-pwa` (Workbox), atualização em modo *prompt* | |
| Validação | Zod | Esquemas dos ficheiros de dados, usados na app, nas tarefas e no CI |
| Tarefas | Node + TypeScript (`scripts/`) | Recolha de preços, meteorologia, validação, construção dos índices |
| Testes | Vitest + Testing Library; Playwright (Chromium e WebKit) | |
| Publicação | GitHub Actions + GitHub Pages | Gratuito em repositórios públicos |

Saem face à proposta inicial: Supabase (base de dados, login, RLS, Edge Functions e Cron) e a biblioteca de acesso ao Supabase.

---

## 4. Organização do repositório

```
perfume-advisor/
  app/                 PWA (React)
  core/                TypeScript puro, sem React: pesquisa, preços/frescura,
                       recomendação, semelhança, consultor
  scripts/             recolher-precos, meteorologia, validar-dados, construir-indices
  dados/               fonte de verdade (ver §5)
  .github/workflows/   publicar.yml (validar, testar, construir, publicar)
  docs/                FASE-0, ARQUITETURA e, mais tarde, dados, fontes, testes, operação
```

---

## 5. Modelo de dados em ficheiros

**Princípios**
- `dados/` é a fonte de verdade. Só muda por alterações registadas no repositório (*commits*), por isso cada mudança fica no histórico e é reversível.
- Cada registo tem um identificador estável e legível (por exemplo `dior-sauvage-edp`).
- **A integridade é verificada em cada alteração.** Um esquema Zod valida cada ficheiro e as ligações entre eles (marca existente, nota existente, variante existente, EAN com dígito de controlo válido). Se falhar, o site não é publicado. Esta verificação substitui as chaves estrangeiras e as restrições de uma base de dados.
- O modelo aprovado mantém-se: **cada concentração é um perfume (composição) próprio**, agrupado por linha, e a **variante é volume + formato + EAN**.
- Cada facto do catálogo leva a sua fonte (URL e data). Sem fonte, a app mostra «Informação não disponível».

**Ficheiros**

| Ficheiro | Conteúdo | Quem altera |
|---|---|---|
| `dados/catalogo/marcas.json` | marcas: nome, país, site | gestão |
| `dados/catalogo/linhas.json` | linhas («Sauvage», …) por marca | gestão |
| `dados/catalogo/familias.json`, `acordes.json`, `notas.json` | taxonomia própria; cada nota pertence a um acorde e tem sinónimos | gestão |
| `dados/catalogo/perfumes/<marca>/<id>.json` | um perfume: nome, concentração, género, descrição, família, ano, perfumistas, imagem, notas por camada (saída, coração, fundo, sem pirâmide) e variantes (volume, formato, EAN). Cada facto com fonte. Estado: rascunho ou verificado | gestão |
| `dados/lojas.json` | lojas: site, termos (URL, data da revisão, resumo), conector, intervalo, atraso mínimo, pausa, nota de portes | gestão |
| `dados/ofertas.json` | ligação variante ↔ loja: URL da página, origem (automática ou manual), confirmação (EAN ou manual) | gestão e associação automática |
| `dados/precos/atual.json` | último estado de cada oferta: preço atual e anterior, disponibilidade, última tentativa, última verificação bem-sucedida, estado, erro | tarefa de recolha |
| `dados/precos/manuais.json` | preços inseridos à mão, com data | gestão |
| `dados/precos/historico/AAAA.jsonl` | **episódios de preço**: oferta, preço, disponibilidade, desde, até. Só abre linha nova quando o preço ou a disponibilidade mudam | tarefa de recolha |
| `dados/execucoes/AAAA-MM.jsonl` | uma linha por execução: início, fim, totais (verificadas, iguais, alteradas, falhadas) e erros | tarefa de recolha |
| `dados/meteo.json` | previsão do IPMA para a tua localidade | tarefa de recolha |

**Gerados na publicação** (não se editam): `catalogo.json`, um pacote compacto para a app, e `indice-pesquisa.json`.

**Calculado no aparelho, nunca guardado:** a **frescura de cada preço** (Atualizado, Desatualizado, Indisponível, Erro na consulta, Fonte não verificada, Manual), com as regras da secção 7.3 da Fase 0. Como é calculada em relação à hora atual do aparelho, um preço antigo nunca aparece como «Atualizado», mesmo que a recolha pare ou que a app esteja sem rede. Também são calculados no aparelho o preço por ml, o «Melhor preço», o perfil olfativo, a estação recomendada e as semelhanças.

**Dados pessoais** (IndexedDB, só no aparelho): favoritos, coleção, avaliação pessoal (fixação e projeção), preferências, alertas de preço e histórico de consultas. Podes **exportá-los e importá-los** num ficheiro, que serve de cópia de segurança e para os passar entre o iPhone e o Mac.

**Volume previsto:** 200 a 500 perfumes cabem em poucas centenas de KB de JSON. O histórico em episódios cresce poucos milhares de linhas por ano.

---

## 6. Recolha automática de preços: onde corre

> **Decidido a 13/12/2026: opção B, Cloudflare Workers.** Os limites do plano gratuito são confirmados no início da Fase 3, antes de escrever a integração.

O código da recolha é um só (`scripts/recolher-precos.ts`) e não depende do sítio onde corre. As regras da Fase 0 mantêm-se todas:
- só as páginas de produto registadas;
- `robots.txt` respeitado e termos de cada loja revistos antes de a ativar;
- identificação honesta e intervalo mínimo entre pedidos;
- nunca contornar bloqueios;
- confirmação da variante por EAN, quarentena de anomalias e episódios de histórico;
- associação automática de ligações pelos *sitemaps*, a testar.

**Limitação encontrada nos termos do GitHub.** Os [termos das GitHub Actions](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features#actions) dizem que, com os servidores do GitHub, as Actions não devem ser usadas para «atividades não relacionadas com a produção, os testes, a implementação ou a publicação do projeto de software», e que só se podem usar «para desenvolver e testar as aplicações». Construir e publicar o site está claramente permitido. Já uma tarefa diária que consulta sites de lojas para recolher preços fica numa zona cinzenta. No pior caso, o GitHub pode desativar as Actions, e a mesma conta tem outros projetos teus.

**Opções**

| | Onde corre a recolha | A favor | Contra |
|---|---|---|---|
| A | **No teu Mac**, como tarefa agendada do macOS, que envia os resultados para o GitHub | 0 €; sem contas novas; claramente dentro dos termos; os pedidos saem de uma ligação doméstica, que as lojas bloqueiam menos do que servidores | Só corre quando o Mac está ligado ou acorda; nos dias em que não corre, os preços aparecem «Desatualizado»; configuração inicial no Mac |
| B | **Cloudflare Workers** (serviço com tarefas agendadas e plano gratuito), que envia os resultados para o GitHub | Não depende do Mac | Mais uma conta; os limites do plano gratuito (tempo de processamento por execução, número de pedidos) têm de ser confirmados; pedidos saem de servidores, com mais risco de bloqueio |
| C | **GitHub Actions** | O mais simples | Zona cinzenta nos termos (acima). **Não recomendo** |

**Recomendação inicial:** A, se o Mac estiver ligado ou for aberto quase todos os dias; caso contrário, B. **Escolhida: B.**

**Atualização manual e alertas:** depende da opção escolhida. Na opção A, é um atalho no Mac. Os alertas de preço são avaliados na app quando a abres (Fase 5). Qualquer forma de notificação será avaliada nessa fase, lembrando que nada de pessoal pode ir para o repositório público.

---

## 7. Publicação

- Workflow `publicar.yml`, disparado por cada alteração em `main`: instala, valida os dados, corre os testes, constrói e publica no GitHub Pages (`actions/deploy-pages`).
- Só uma publicação de cada vez (grupo de concorrência). A mais recente substitui as anteriores.
- Endereço previsto: `https://tiagojvlourenco.github.io/perfume-advisor/`.
- O site leva `noindex`, para os motores de pesquisa não o indexarem. Continua acessível a quem tiver o endereço.
- Nos repositórios públicos, as Actions são gratuitas ([documentação do GitHub](https://docs.github.com/en/actions/concepts/billing-and-usage)). Confirmo os limites de tamanho e tráfego do Pages na Fase 1; um catálogo pessoal fica muito abaixo deles.

---

## 8. PWA e offline

- Manifest com âmbito `/perfume-advisor/`, ícones (incluindo 180 px para o iPhone e *maskable*), `display: standalone` e ecrãs de arranque do iPhone.
- Service Worker:
  - *precache* da casca da app e das fontes;
  - imagens em cache;
  - os ficheiros de dados são pedidos primeiro à rede e, sem rede, servidos do IndexedDB **com a data em que foram obtidos**.
- Sem rede, aparece uma faixa discreta: «Sem ligação — dados de 13/12 às 09:12». A frescura de cada preço continua a ser calculada pela hora atual.
- Atualizações da app com aviso «Nova versão disponível — Atualizar».
- **Não há login.** O aparelho não guarda credenciais nem sessões.

---

## 9. Segurança e privacidade

- **Repositório e site públicos:** só catálogo, lojas e preços. Nunca entram dados pessoais, credenciais nem endereços de e-mail.
- **Credenciais:** a app não tem nenhuma. A tarefa de recolha (opções A e B) usa uma chave do GitHub com acesso só a este repositório, guardada no Porta-chaves do macOS (A) ou nos segredos do Cloudflare (B). Nunca fica no repositório.
- **Os registos das Actions são públicos:** os scripts nunca escrevem segredos nem dados pessoais nos registos.
- **Gestão:** o GitHub é a área de gestão, protegida pela tua conta. Recomendo ativar a autenticação em dois passos, se ainda não estiver.
- A validação automática impede a publicação de dados inválidos. Uma *Content Security Policy* limita o que a página pode carregar.

**Direitos de autor num site público.** Com o site público, o risco de usar fotografias e textos de terceiros aumenta. Proposta:
- **Descrições:** resumos escritos por nós, com ligação para a página oficial como fonte, em vez de copiar o texto da marca.
- **Notas olfativas, concentrações e volumes:** são factos e podem ser publicados com a fonte.
- **Fotografias:** por omissão, um marcador gráfico elegante (marca, nome e cor da família olfativa). Podes acrescentar fotografias tuas dos perfumes da tua coleção, guardadas só no aparelho. Imagens licenciadas ficam para avaliar mais tarde.
- **Scento:** confirmar, antes da Fase 2, se os termos da API permitem mostrar os dados num site público, e com que atribuição.

---

## 10. O que muda face à proposta inicial

| Deixa de existir | Substituído por |
|---|---|
| Base de dados Supabase, RLS, chaves estrangeiras | Ficheiros JSON validados em cada alteração |
| Login | Sem login: site público e dados pessoais só no aparelho |
| Área de gestão dentro da app | GitHub (ou pedidos a mim) |
| «Atualizar agora» na app | Depende da opção de recolha (§6) |
| Sincronização entre iPhone e Mac | Exportar e importar um ficheiro. Sincronização futura possível com um segundo repositório **privado** só para dados pessoais, que exige uma chave no aparelho; decidimos quando for preciso |
| Notificações push da app | Alertas mostrados na app; outras formas avaliadas na Fase 5 |
| Cópias de segurança semanais | O próprio histórico do repositório |

---

## 11. Plano por fases (ajustado)

| Fase | Entregáveis |
|---|---|
| **1. Fundação** | Estrutura do repositório; Vite, React, TS e Tailwind com *design tokens*; navegação (barra inferior no iPhone, lateral no Mac); claro e escuro; PWA (manifest, ícones, arranque, Service Worker, página offline, «Nova versão»); esquemas Zod dos ficheiros de dados e validação; workflow de publicação no Pages; testes no CI; instalação real no iPhone |
| **2. Catálogo** | Taxonomia; importação da Scento para rascunhos com fonte, se os termos o permitirem; ~60 perfumes verificados; pesquisa sem acentos e tolerante a erros; filtros combináveis e ordenação; ficha do perfume; guia de gestão pelo GitHub |
| **3. Preços** | Decisão sobre onde corre a recolha (§6); revisão dos termos por loja; conector genérico de dados estruturados; associação automática por *sitemaps*; preços manuais; episódios; anomalias; frescura; comparação; página de estado das execuções; relatório de cobertura real por loja |
| **4. Inteligência** | Perfil olfativo; recomendações sazonais com IPMA; semelhantes; alternativas económicas e premium; consultor por regras |
| **5. Personalização** | Preferências; favoritos; coleção; avaliação pessoal; alertas; histórico de consultas; exportar e importar |
| **6. Polimento e auditoria** | Testes completos (Chromium e WebKit), testes reais no iPhone e no Mac, offline, desempenho, segurança e documentação final |

---

## 12. Riscos próprios desta arquitetura

| Risco | Mitigação |
|---|---|
| Termos das GitHub Actions para a recolha | A recolha corre no Cloudflare Workers, fora das Actions |
| Os dados pessoais perdem-se se o Safari limpar o armazenamento | Com a app instalada no ecrã principal o risco é menor; exportação fácil e lembrete periódico para fazer cópia |
| Site público: direitos de imagens e textos | Marcadores gráficos, descrições próprias com fonte, `noindex` (§9) |
| A recolha não corre num dia (Mac desligado, falha) | A frescura é calculada no aparelho: os preços passam a «Desatualizado» e nunca aparecem como atuais |
| Edições e recolha a mexer nos mesmos ficheiros | A recolha só escreve em `dados/precos/`, `dados/execucoes/` e `dados/meteo.json`; a gestão escreve no resto |

---

## 13. Decisões

| # | Decisão | Estado |
|---|---|---|
| 1 | Modelo «composição» (concentração = perfume próprio; variante = volume + formato + EAN) | Aprovado a 13/12/2026 |
| 2 | Preços automáticos como via principal; manual só como recurso | Aprovado a 13/12/2026 |
| 3 | Repositório próprio, independente da Evolve | Criado a 13/12/2026 |
| 4 | Tudo no GitHub, sem Supabase; repositório e site públicos | Aprovado a 13/12/2026 |
| 5 | Onde corre a recolha diária | **B: Cloudflare Workers**, escolhida a 13/12/2026 |
| 6 | Fotografias: marcadores gráficos e fotos tuas, guardadas no aparelho | Proposta; podes rever |
