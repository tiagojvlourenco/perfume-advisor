# Fase 2 — Catálogo: desenho

Data: 13/12/2026. Aprovado pelo utilizador em conversa («Avança»), com a lista de perfumes ainda por aprovar (secção 7).

## 1. Intenção

Dar à app um catálogo inicial em que se possa confiar: cerca de 60 perfumes (masculinos, femininos e unissexo), cada um com a fonte de cada informação, e as ferramentas para o percorrer: pesquisa, filtros combináveis, ordenação e uma ficha por perfume.

Princípio que manda em tudo: menos perfumes e menos campos, mas verdadeiros. O que não tiver fonte fica «Informação não disponível».

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**
- Catálogo inicial verificado na fonte oficial da marca.
- Explorar: pesquisa que ignora acentos, maiúsculas e pontuação, e tolera pequenos erros («sauvag» e «sovage» encontram Sauvage); filtros por género, família, concentração, marca e nota, combináveis; ordenação por nome ou marca.
- Ficha do perfume: marca, nome, concentração, género, família, resumo, notas, tamanhos, ano e perfumista quando a marca os publica, e a fonte de cada bloco com a data da consulta.
- Acesso rápido à pesquisa a partir do Início.
- Guia para acrescentar ou corrigir perfumes pelo GitHub.

**Não objetivos (ficam para fases seguintes)**
- Preços e comparação (Fase 3). A ficha diz que ainda não há preços.
- Estação, ocasiões e perfumes semelhantes (Fase 4); fixação, projeção, favoritos e coleção (Fase 5). A ficha mostra esses blocos como «Informação não disponível», sem inventar valores.
- Códigos de barras (EAN): quase nunca estão nos sites das marcas; chegam com as lojas, na Fase 3.

**Antiobjetivos (falhanço mesmo que «funcione»)**
- Um dado sem fonte, ou com uma fonte que não o diz.
- Texto ou fotografias copiados das marcas: o site é público.
- Confundir concentrações: Sauvage EDT e Sauvage EDP são perfumes diferentes, ligados pela linha «Sauvage».
- Uma pesquisa que esconde resultados por causa de um acento ou de um apóstrofo (J’adore, J'adore, Jadore).

## 3. Restrições

- Arquitetura «só GitHub» em vigor: os dados são ficheiros JSON em `dados/`, validados pelo contrato da Fase 1 (`core/dados/esquemas.ts`) e publicados pela CI. Só os perfumes `verificado` chegam à app.
- Sem dependências novas: a pesquisa tolerante a erros é escrita por nós (o catálogo tem dezenas de perfumes, não milhares).
- Sem rede durante a utilização: a pesquisa e os filtros correm sobre a cópia do catálogo que a app já guarda.
- Português europeu em todo o texto visível.

## 4. Abordagens consideradas

1. **Catálogo curado à mão, verificado na marca (escolhida).** Cada perfume é lido na página oficial da marca; os factos (notas, tamanhos, ano, perfumista, família quando dita) passam para JSON com a fonte e a data; o resumo é escrito por nós. Lento, mas cada dado é verificável.
2. **Importar da API da Scento e corrigir depois.** Rápido, mas a Scento não tem a Chanel e já mostrou erros (perfumista errado no YSL Y EDP). Os termos permitem consultas, não reconstruir o catálogo. Serve só de rascunho, nunca de fonte.
3. **Retalhistas como fonte principal.** As fichas das lojas copiam o material da marca, às vezes com erros, e mudam sem aviso. Ficam apenas como fonte de recurso (secção 5.2).

## 5. Decisões

### 5.1 Fontes por campo

| Campo | Fonte | Sem fonte |
|---|---|---|
| Notas | página oficial da marca | o perfume fica em rascunho (não é publicado) |
| Tamanhos (ml) | site da marca para Portugal ou UE | o perfume fica em rascunho |
| Resumo | escrito por nós a partir da página da marca (a fonte é essa página) | o perfume fica em rascunho |
| Família | a da marca quando a publica; senão, classificação nossa (5.3) | — |
| Género | o da marca (secção em que o vende) | — |
| Ano, perfumista | só se a marca os publicar | «Informação não disponível» |

### 5.2 Fonte de recurso

Quando a página da marca não se consegue ler ou não indica as notas ou os tamanhos, aceita-se a página de produto de uma perfumaria portuguesa (Primor, Douglas, Notino, Perfumes & Companhia). A ficha mostra sempre qual foi a fonte, por isso um dado de retalhista nunca passa por oficial. A Fragrantica e a Parfumo continuam excluídas (termos).

### 5.3 Famílias

Lista curta de famílias principais, escrita por nós e documentada em `docs/CATALOGO.md`: Cítrica, Aromática, Aquática, Verde, Floral, Frutada, Chipre, Amadeirada, Âmbar (oriental), Gourmand, Couro. Cada perfume tem uma família principal. Quando a marca diz a família, usa-se a correspondente; quando não diz, atribuímo-la pelas notas oficiais com a regra documentada, e a fonte fica marcada como «classificação do Perfume Advisor» (novo tipo de fonte `classificacao_propria`). As nuances vêm das notas, agrupadas por categoria (cítricos, florais, amadeirados, especiados…).

### 5.4 Pirâmide

Se a marca dá saída, coração e fundo, a ficha mostra a pirâmide. Se dá só «notas principais», a ficha mostra «Notas principais» sem as dividir. Nunca se reparte por camadas o que a marca não repartiu.

### 5.5 Regras novas no contrato de dados

- Um perfume `verificado` tem de ter pelo menos um tamanho.
- Novo tipo de fonte `classificacao_propria`, permitido só na família.

### 5.6 Pesquisa

- Normaliza o texto: minúsculas, sem acentos, apóstrofos e hífenes tratados como separadores ou removidos («J’adore» = «jadore» = «j adore»).
- Procura no nome, na linha, na marca, na concentração (por extenso ou abreviada: «edp») e nas notas (incluindo sinónimos).
- Tolera erros: até 4 letras, nenhum; com 5 letras, 1 erro (troca, falta, a mais ou duas letras trocadas); com 6 ou mais, 2 erros (é o que permite «sovage» → Sauvage). Aceita prefixos («sauv»).
- Ordena por relevância: correspondência no nome antes da marca, e a marca antes das notas; exata antes de aproximada.

### 5.7 Filtros

- Facetas: género, família, concentração, marca, nota.
- Dentro da mesma faceta, «ou»; entre facetas, «e».
- Cada opção mostra quantos perfumes ficariam com ela; as opções que dariam 0 aparecem desativadas.
- O estado (pesquisa, filtros, ordem) fica no endereço (`#/explorar?q=…&genero=…`), para o botão «voltar» e as ligações guardadas funcionarem. Valores desconhecidos no endereço são ignorados.

### 5.8 Ecrãs

```
Explorar                                   Ficha  (#/perfume/<id>)
┌──────────────────────────────────┐       ┌──────────────────────────────┐
│ Explorar                         │       │ ‹ Explorar                   │
│ [ Pesquisar nome, marca, nota  ] │       │ ┌──────────────┐ DIOR        │
│ [Filtros · 2]   Ordenar: Nome ▾  │       │ │   cartão     │ Sauvage     │
│ Masculino ✕  Amadeirada ✕        │       │ │   gráfico    │ Eau de Parfum│
│ 12 perfumes                      │       │ └──────────────┘ Masculino · │
│ ┌──────┐ ┌──────┐ ┌──────┐       │       │                  Amadeirada  │
│ │DIOR  │ │CHANEL│ │RABANNE│      │       │ Resumo (nosso) …             │
│ │Sauvage│ │Bleu de│ │Invictus│   │       │ Notas: saída · coração · fundo│
│ │EDP   │ │Chanel │ │EDT   │      │       │ Tamanhos: 60 ml · 100 ml …   │
│ └──────┘ └──────┘ └──────┘       │       │ Ano · Perfumista             │
└──────────────────────────────────┘       │ Estação, ocasiões, fixação,  │
                                           │ projeção: Informação não     │
                                           │ disponível                   │
                                           │ Preços: chegam na Fase 3     │
                                           │ Fontes: marca, consultada em │
                                           └──────────────────────────────┘
```

- O cartão gráfico substitui a fotografia: fundo areia, marca em versaletes, nome em Cormorant, concentração em baixo. É o mesmo componente na lista e na ficha.
- Filtros numa folha que abre por cima (iPhone e Mac), com as facetas e as contagens.
- Ficha de um id que não existe: «Perfume não encontrado», com ligação para Explorar.
- Início: campo de pesquisa que leva a Explorar com o termo.

## 6. O que fica ao critério de quem implementa

Estilos exatos, nomes internos de componentes, a fórmula de relevância dentro das regras de 5.6, e a tabela de correspondência entre as palavras das marcas e as famílias (documentada em `docs/CATALOGO.md`).

## 7. Lista inicial proposta (por aprovar)

Escolhida a partir das listas de mais vendidos da Primor (femininos e masculinos, 2024–2026) e de destaques da Douglas e da Notino, com mistura de gamas: acessível (A), marcas de designer (D) e nicho ou premium (N). Os perfumes que não se consigam verificar ficam em rascunho e não são publicados; digo quais no fim.

**Masculinos (20):** Dior Sauvage EDT (D), Dior Sauvage EDP (D), Chanel Bleu de Chanel EDP (D), Rabanne Invictus EDT (D), Rabanne 1 Million EDT (D), Jean Paul Gaultier Le Male EDT (D), Armani Acqua di Giò EDT (D), Armani Stronger With You Intensely EDP (D), YSL Y EDP (D), Versace Eros EDT (D), Versace Dylan Blue EDT (D), Boss Bottled EDT (D), Carolina Herrera Bad Boy EDT (D), Valentino Born in Roma Uomo EDT (D), Prada L’Homme EDT (D), Dolce & Gabbana K EDT (D), Cartier Pasha Édition Noire Sport EDT (D), Davidoff Cool Water EDT (A), Calvin Klein Eternity for Men EDT (A), Tous Man Chill EDT (A).

**Femininos (20):** Lancôme La Vie Est Belle EDP (D), YSL Black Opium EDP (D), YSL Libre EDP (D), Dior J’adore EDP (D), Dior Miss Dior EDP (D), Chanel Coco Mademoiselle EDP (D), Chanel N°5 EDP (D), Rabanne Olympéa EDP (D), Armani My Way EDP (D), Armani Sì EDP (D), Carolina Herrera Good Girl EDP (D), Mugler Alien EDP (D), Viktor & Rolf Flowerbomb EDP (D), Lancôme Idôle EDP (D), Dolce & Gabbana Light Blue EDT (D), Dolce & Gabbana The One EDP (D), Prada Infusion d’Iris EDP (D), Cacharel Yes I Am EDP (A), DKNY Be Delicious EDP (A), Rochas Eau de Rochas EDT (A).

**Unissexo (20):** Calvin Klein CK One EDT (A), Calvin Klein CK Be EDT (A), Lattafa Khamrah EDP (A), Bvlgari Eau Parfumée au Thé Vert (D), Escentric Molecules Molecule 01 (N), Juliette Has a Gun Not a Perfume EDP (N), Jo Malone Wood Sage & Sea Salt (N), Jo Malone English Pear & Freesia (N), Le Labo Santal 33 EDP (N), Maison Margiela Replica Jazz Club EDT (N), Maison Margiela Replica By the Fireplace EDT (N), Byredo Gypsy Water EDP (N), Diptyque Tam Dao EDP (N), Diptyque Philosykos EDT (N), Maison Francis Kurkdjian Baccarat Rouge 540 EDP (N), Acqua di Parma Colonia (N), Tom Ford Oud Wood EDP (N), Tom Ford Neroli Portofino EDP (N), Hermès Un Jardin sur le Nil EDT (N), Creed Silver Mountain Water EDP (N).

O género final é o que a marca indica; se não coincidir com o desta lista, muda e fica registado.
