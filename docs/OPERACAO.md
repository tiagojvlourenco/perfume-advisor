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

Em **Definições → Tema**: Automático (segue o modo claro ou escuro do aparelho), Claro ou Escuro. A escolha fica guardada no aparelho (é o único valor guardado em `localStorage`).
