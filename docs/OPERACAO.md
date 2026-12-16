# Operação

Como trabalhar no Perfume Advisor, publicar o site e instalar a app. A arquitetura está em [ARQUITETURA.md](ARQUITETURA.md).

## Comandos

Requer Node 22 ou mais recente.

| Comando | O que faz |
|---|---|
| `npm ci` | Instala as dependências exatamente como estão no `package-lock.json`. |
| `npm run dev` | Gera o catálogo a partir de `dados/` e abre a app em modo de desenvolvimento. |
| `npm run dados:validar` | Valida todos os ficheiros de `dados/`: esquemas e ligações entre ficheiros. Mostra cada problema com o ficheiro e o campo. |
| `npm run dados:construir` | Valida e gera `app/public/dados/catalogo.json`, o pacote que a app descarrega. Só entram perfumes com `estado: "verificado"`. |
| `npm test` | Testes unitários e de integração (Vitest). |
| `npm run tipos` | Verificação de tipos (TypeScript). |
| `npm run e2e` | Testes de ponta a ponta (Playwright): constrói o site e testa-o no Chromium e com as dimensões do iPhone. No CI também no WebKit (motor do Safari). |
| `npm run build` | Valida os dados e constrói o site em `dist/`. |
| `npm run icones` | Redesenha os ícones e os ecrãs de arranque do iPhone e atualiza a lista em `app/index.html`. Só é preciso se mudar o desenho. |

## Dados

`dados/` é a fonte de verdade do catálogo, das lojas e dos preços. O catálogo tem 55 perfumes verificados (Fase 2); as lojas e os preços chegam na Fase 3. As regras do catálogo (fontes aceites, famílias, como acrescentar ou corrigir um perfume) estão em [`docs/CATALOGO.md`](CATALOGO.md).

Regras que a validação garante:

- cada perfume fica em `dados/catalogo/perfumes/<marca>/<id>.json`, com ids só em minúsculas, algarismos e hífenes;
- cada concentração é um perfume próprio; as variantes são volume + formato + EAN (o EAN tem de ter o dígito de controlo certo e não pode repetir-se);
- um perfume só é publicado com `estado: "verificado"`, e para isso precisa de descrição e de pelo menos uma nota;
- cada facto tem fonte (URL e data de consulta);
- uma loja com verificação automática de páginas só pode estar ativa com os termos revistos (URL, data e resumo);
- os preços guardam-se em cêntimos inteiros.

Para adicionar ou corrigir dados: editar os ficheiros (no GitHub ou localmente), correr `npm run dados:validar` e gravar no `main`. Se a validação falhar, o site não é publicado e o site anterior continua no ar.

## Publicação automática

O workflow `.github/workflows/publicar.yml` corre em cada alteração:

1. **verificar** (em cada push e pull request): instala, valida os dados, verifica os tipos, corre os testes unitários e os de ponta a ponta (Chromium, iPhone e WebKit) e constrói o site;
2. **publicar** (só em push para `main` e só se o passo anterior passar): publica `dist/` no GitHub Pages.

Endereço do site: <https://tiagojvlourenco.github.io/perfume-advisor/>

O site tem `noindex`: não aparece nos motores de pesquisa.

### Os dois passos manuais, feitos uma única vez

1. **Tornar o repositório público:** no GitHub, abrir o repositório → **Settings → General** → no fundo, «Danger Zone» → **Change visibility → Change to public**. No plano gratuito, o GitHub Pages só publica repositórios públicos. O repositório não contém dados pessoais nem segredos.
2. **Ativar o GitHub Pages pelo workflow:** **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Depois disso, voltar a correr o workflow (separador **Actions → Verificar e publicar → Run workflow**) ou gravar qualquer alteração no `main`.

## Instalar no iPhone

1. Abrir <https://tiagojvlourenco.github.io/perfume-advisor/> no **Safari**.
2. Tocar em **Partilhar** (o quadrado com a seta) → **Adicionar ao ecrã principal** → **Adicionar**.
3. A app abre em ecrã inteiro, com o ícone «P» e o ecrã de arranque claro ou escuro, conforme o modo do iPhone.

No Mac: no Safari, **Ficheiro → Adicionar à Dock**; no Chrome, o ícone de instalar na barra de endereço.

## Atualizações e funcionamento sem rede

- Quando há uma versão nova, a app mostra «Nova versão disponível». Só atualiza quando se carrega em **Atualizar**; nunca recarrega sozinha.
- A app (código, estilos, tipos de letra e ícones) fica guardada no aparelho e abre sem rede.
- Os dados não ficam na cache do Service Worker: a última cópia válida fica no aparelho (IndexedDB), com a data em que foi obtida. Sem rede, a app mostra «Sem ligação — dados de 13/12 às 09:12». Se o ficheiro publicado estiver inválido, a app continua com a última cópia válida e avisa.
- Na primeira abertura sem rede e sem cópia guardada, a app diz «Ainda não há dados guardados neste aparelho. Liga-te à internet para os obter.»

## Tema

Em **Definições → Tema**: Automático (segue o modo claro ou escuro do aparelho), Claro ou Escuro. A escolha fica guardada no aparelho, em `localStorage`. O único outro valor guardado aí é a chave de atualização, se a escreveres no ecrã de Gestão (ver «Recolha de preços»).

## Recolha de preços: configuração e manutenção

O serviço de recolha é um Worker do Cloudflare, no plano gratuito. Corre a cada minuto, lê uma ou duas páginas de lojas, guarda o estado numa base D1 e publica os preços no repositório uma vez por dia. Cada loja e a decisão sobre ela estão em [LOJAS.md](LOJAS.md). O código está em `recolha/` e a configuração em `recolha/wrangler.jsonc`.

**Custo:** 0 €. Tudo cabe no plano gratuito do Cloudflare:
- Workers: 100 000 pedidos por dia, com 10 ms de CPU por execução;
- D1: base de dados gratuita;
- compilação a partir do GitHub: 3 000 minutos por mês;
- registos: 500 MB por dia, guardados 7 dias.

O GitHub também não cobra nada, porque o repositório é público.

**Segredos:** são dois, o `GITHUB_TOKEN` e a `CHAVE_ATUALIZACAO`. Escrevem-se só no painel do Cloudflare. Nunca vão para o repositório, para o código da app nem para a conversa com o Claude.

### Configuração, feita uma única vez

Os nomes dos menus estão em inglês, como aparecem no painel do Cloudflare e no GitHub.

**1. Criar a conta no Cloudflare.**
Em <https://dash.cloudflare.com/sign-up>, cria uma conta gratuita com o teu e-mail e confirma o e-mail. Não é preciso cartão nem domínio.

**2. Criar a base de dados.**
1. No painel, abre **Storage & databases → D1 SQL database** (ou vai diretamente a <https://dash.cloudflare.com/?to=/:account/workers/d1>).
2. Carrega em **Create Database**.
3. Nome: `perfume-advisor`. Em **Location hint** podes escolher **Western Europe**; é opcional.
4. Carrega em **Create**.
5. Na página da base, copia o **Database ID**, um código com o formato `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`.
6. Envia o Database ID ao Claude. Não é um segredo: só funciona dentro da tua conta.

**Espera pela confirmação do Claude antes do passo 3.** O Claude escreve o identificador em `recolha/wrangler.jsonc`, sem o qual a primeira publicação falha.

**3. Criar o Worker a partir do repositório.**
1. Abre **Workers & Pages** e carrega em **Create application**.
2. Escolhe **GitHub** e autoriza o Cloudflare na tua conta do GitHub. Quando o GitHub perguntar, dá acesso **só** ao repositório `perfume-advisor` (**Only select repositories**).
3. Escolhe o repositório `perfume-advisor` e preenche:
   - **Project name:** `perfume-advisor-recolha`. Tem de ser exatamente este nome, que é o de `recolha/wrangler.jsonc`.
   - **Build command:** vazio.
   - **Deploy command:** `npx wrangler deploy`.
   - **Root directory:** `recolha` (em **Advanced settings**, se não estiver à vista).
   - Ramo: `main`.
4. Carrega em **Save and Deploy**. Se o Cloudflare pedir para escolheres um subdomínio `workers.dev` para a conta, escolhe um nome qualquer.
5. Depois da primeira publicação, abre o Worker → **Settings → Build → Build watch paths** e escreve em **Include paths**: `recolha/*, core/*`. Assim só há compilação quando o código do serviço muda, e não a cada publicação diária de preços.

**4. Criar o token do GitHub e guardá-lo no Worker.**
1. No GitHub: a tua fotografia (canto superior direito) → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Preenche:
   - **Token name:** `perfume-advisor-recolha`.
   - **Expiration:** **Custom**, com a data de daqui a um ano. Anota essa data num lembrete, duas semanas antes.
   - **Repository access:** **Only select repositories** → `perfume-advisor`.
   - **Permissions → Repository permissions → Contents:** **Read and write**. O GitHub junta sozinho **Metadata: Read-only**. Não dês mais nenhuma permissão.
3. Carrega em **Generate token** e copia o token. O GitHub só o mostra uma vez.
4. No Cloudflare: **Workers & Pages** → `perfume-advisor-recolha` → **Settings → Variables and Secrets → Add**.
   - **Type:** **Secret**.
   - **Variable name:** `GITHUB_TOKEN`.
   - **Value:** o token.
5. Carrega em **Deploy**.

**5. Criar a chave de atualização e guardá-la no Worker.**
1. No gestor de palavras-passe (por exemplo, a app Palavras-passe do iPhone e do Mac), gera uma palavra-passe aleatória com pelo menos 32 caracteres. Guarda-a com o nome «Perfume Advisor — chave de atualização».
2. No Cloudflare, no mesmo sítio do passo 4, acrescenta outro segredo:
   - **Type:** **Secret**.
   - **Variable name:** `CHAVE_ATUALIZACAO`.
   - **Value:** a chave.
3. Carrega em **Deploy**.

A chave serve só para pedir uma atualização de preços, no máximo uma vez por hora; não dá acesso a mais nada. Na app, escreve-a uma vez em cada aparelho, em **Definições → Gestão da recolha de preços → Chave de atualização**.

**6. Enviar ao Claude o endereço do Worker.**
O endereço aparece na página do Worker e termina em `.workers.dev`, por exemplo `https://perfume-advisor-recolha.<subdomínio>.workers.dev`. Não é segredo. O Claude põe-no na app, para o botão «Atualizar agora» funcionar.

### Primeiro arranque: o teste real

O Worker começa em modo de teste (`MODO: "sonda"` em `recolha/wrangler.jsonc`):
- durante cerca de 7 minutos, lê uma página fixa da Primor, da Notino e da Perfumes & Companhia, primeiro uma por minuto, depois duas e três;
- grava num ficheiro do repositório, `dados/execucoes/sonda.json`, o que conseguiu ler e se a leitura coube no limite de CPU;
- depois pára.

Com esse resultado, o Claude decide quantas páginas o serviço lê por minuto e que lojas ficam ativas, e muda o Worker para o modo normal.

### Ver o que o serviço está a fazer

- **Na app:** **Definições → Gestão da recolha de preços** mostra a última publicação, o último ciclo, o estado de cada loja e as ofertas com erro.
- **No repositório:**
  - `dados/precos/recolha.json`: estado de cada loja;
  - `dados/execucoes/AAAA-MM.jsonl`: uma linha por ciclo diário;
  - `dados/precos/historico/AAAA-MM.jsonl`: as mudanças de preço.
- **No Cloudflare:**
  - **Workers & Pages** → `perfume-advisor-recolha` → **Observability**: cada execução de minuto, com os erros. Os registos ficam 7 dias. Uma execução cortada pelo limite de CPU aparece como `exceededCpu`.
  - As compilações estão em **Deployments → View build history**.

Se os preços deixarem de atualizar durante mais de 36 horas, a app mostra um aviso. As causas mais prováveis são o token do GitHub ter expirado, ou uma loja ter mudado a página ou passado a bloquear pedidos.

### Renovar o token do GitHub (uma vez por ano)

1. No GitHub: **Settings → Developer settings → Personal access tokens → Fine-grained tokens** → `perfume-advisor-recolha` → **Regenerate token**. Escolhe de novo **Custom**, a um ano, e copia o token novo.
2. No Cloudflare: **Workers & Pages** → `perfume-advisor-recolha` → **Settings → Variables and Secrets**. Em `GITHUB_TOKEN`, edita o valor, cola o token novo e carrega em **Deploy**.
3. Atualiza a data no lembrete.

Enquanto o token estiver expirado, a recolha continua, mas não publica nada. Depois da renovação, a publicação seguinte leva tudo o que ficou por publicar.

