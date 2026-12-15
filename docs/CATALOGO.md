# Catálogo: regras e guia de manutenção

O catálogo é a parte da app em que mais facilmente se infiltram erros. Estas regras existem para que cada informação mostrada tenha uma fonte que a diga de facto. Princípio: **menos perfumes e menos campos, mas verdadeiros.** O que não tiver fonte aparece como «Informação não disponível».

## Onde estão os dados

| Ficheiro | Conteúdo |
|---|---|
| `dados/catalogo/marcas.json` | Marcas (id, nome, site oficial) |
| `dados/catalogo/linhas.json` | Linhas que agrupam concentrações do mesmo perfume (ex.: «Sauvage») |
| `dados/catalogo/familias.json` | Famílias olfativas (lista fixa, abaixo) |
| `dados/catalogo/acordes.json` | Categorias das notas (cítricos, florais, amadeirados…) |
| `dados/catalogo/notas.json` | Notas olfativas, com a categoria e sinónimos para a pesquisa |
| `dados/catalogo/perfumes/<marca>/<perfume>.json` | Um ficheiro por perfume (uma concentração) |

Só os perfumes com `"estado": "verificado"` chegam à app. O contrato completo está em `core/dados/esquemas.ts`; `npm run dados:validar` aponta qualquer erro com o ficheiro e o campo.

## Fontes por campo

| Campo | Fonte aceite | Sem fonte |
|---|---|---|
| Notas | página oficial da marca | o perfume não é publicado |
| Tamanhos (ml) | site da marca, de Portugal ou da UE sempre que possível (senão o internacional ou o dos EUA; a fonte diz qual) | o perfume não é publicado |
| Resumo | escrito por nós a partir da página da marca (a fonte é essa página) | o perfume não é publicado |
| Família | a da marca, quando a publica; senão, classificação nossa (abaixo) | — |
| Concentração | página oficial da marca; se não a disser, a da perfumaria portuguesa | o perfume não é publicado |
| Género | a secção em que a marca o vende (homem, mulher, unissexo); se a marca não o indicar, fica o da lista aprovada, desde que nenhuma fonte o contrarie | se uma fonte o contrariar, fica «Por verificar» |
| Ano de lançamento, perfumista | só se a marca os publicar | «Informação não disponível» |

Cada bloco guarda a fonte: `url`, `consultadaEm` (AAAA-MM-DD) e `tipo`. A ficha mostra todas as fontes, com a data.

Os tamanhos contam quando estão à venda numa página da marca, mesmo que seja no cartão do produto mostrado noutra página do mesmo site (a fonte é essa página). Tamanhos só em onças (fl. oz) não se convertem: procura-se outra fonte em ml.

**Fonte de recurso.** Quando a página da marca não se consegue ler ou não indica as notas ou os tamanhos, aceita-se a página de produto de uma perfumaria portuguesa (Primor, Douglas, Notino, Perfumes & Companhia), ou a lista da gama nessa perfumaria quando mostra o volume do produto,, com `"tipo": "retalhista"`. A ficha mostra-a como «Perfumaria», por isso nunca passa por oficial. A Fragrantica e a Parfumo não se usam (os termos não o permitem), e a API da Scento serve só de rascunho, nunca de fonte.

**Proibido:** copiar texto ou fotografias das marcas (o site é público), e completar dados «de memória».

## Famílias olfativas

Lista fixa (`familias.json`): Cítrica, Aromática, Aquática, Verde, Floral, Frutada, Chipre, Amadeirada, Âmbar (oriental), Gourmand, Couro. Cada perfume tem **uma** família principal; as nuances vêm das notas.

**Quando a marca diz a família**, usa-se a correspondente e a fonte é a página da marca (`marca_oficial`). Conta tanto um campo «família olfativa» como uma descrição explícita do carácter do perfume na página (ex.: «notes hespéridées et poivrées», «the fresh aquatic character»). Nas designações compostas, conta o elemento principal: em inglês é a última palavra («amber aromatic» → Aromática; «ambery aromatic woody» → Amadeirada); em francês e italiano é a primeira («ambré boisé» → Âmbar; «legnosa, orientale e fresca» → Amadeirada); numa lista de adjetivos («hespéridées et vanillées») conta o primeiro. Em espanhol e em português, como em francês, conta a primeira («chipre frutal» → Chipre; «cítrica aromática» → Cítrica). Se a própria marca disser qual é o elemento principal (por exemplo, «crisp citrus oils … amber undertones»), prevalece o que ela diz. Se a página tiver um campo de família, esse campo prevalece sobre frases soltas da descrição. «Fresh» ou «frais» sozinhos não são família da lista: nesse caso aplica-se a classificação própria.

| A marca diz | Família |
|---|---|
| «boisé aromatique», «aromatic woody», «amadeirado aromático», «woody», «accord: woody», «floral woody», «amber woody», «note legnose e fruttate» | Amadeirada |
| «fougère», «aromatic fougère», «aromático» | Aromática |
| «floral», «floral fruité», «white floral», «floral boisé», «ambery floral», «floral-aldeído», «floral lavande» | Floral |
| «oriental», «ambré», «amber», «floral oriental», «oriental épicé», «floral amber», «fragrância ambarada», «warm & spicy», «oriental, gourmand» | Âmbar |
| «gourmand», «oriental gourmand», «floral gourmand», «iris gourmand» | Gourmand |
| «chypre», «chypre floral», «chipre frutal» | Chipre |
| «hespéridé», «agrumes», «citrus», «cítrico», «eau de cologne», «cítrica aromática», «cítrico almiscarado fresco», «citrus, fruity & woody» | Cítrica |
| «aquatic», «marine», «aquático» | Aquática |
| «fruity», «frutado» | Frutada |
| «green», «vert», «verde», «green and woody» | Verde |
| «leather», «cuir», «couro» | Couro |

**Quando a marca não diz a família**, atribuímo-la pelas notas oficiais e a fonte fica `"tipo": "classificacao_propria"`, com o URL desta secção. A app mostra-a como «Classificação do Perfume Advisor». Regra:

1. Juntar as notas oficiais por categoria (`acordes.json`).
2. A família é a da categoria com mais peso no **coração e fundo** (ou nas notas principais, se não houver pirâmide). As notas de saída só decidem se forem quase todas da mesma categoria (perfumes cítricos ou aquáticos).
3. Correspondência das categorias: cítricos → Cítrica; aromáticos → Aromática; aquáticos → Aquática; verdes → Verde; florais → Floral; frutados → Frutada; musgo de carvalho com citrinos e patchouli → Chipre; amadeirados e terrosos → Amadeirada; ambarados, resinosos e especiados quentes → Âmbar; gourmand → Gourmand; couro e fumados → Couro. Os almiscarados e os aldeídicos não decidem família, nem as especiarias frescas (cardamomo, pimentas): só as especiarias quentes (canela, cravinho, noz-moscada) contam para Âmbar.
4. Em caso de empate, decide a nota de fundo mais marcada e regista-se a escolha na mensagem do commit.

A classificação própria só se aceita na família: o contrato recusa-a em qualquer outro campo.

## Notas

- Usar o nome em português europeu quando existe (bergamota, flor de laranjeira, fava-tonka, patchouli, vetiver, ambroxan). Os sinónimos noutras línguas («bergamote», «tonka bean») vão em `sinonimos`, para a pesquisa os encontrar.
- Cada nota tem uma categoria (`acordeId`), atribuída por nós segundo a lista de `acordes.json`: ex. pimenta de Sichuan → especiados; ambroxan → ambarados; almíscar → almiscarados; musgo de carvalho → terrosos.
- **Pirâmide:** só se a marca separar saída, coração e fundo. Se der apenas «notas principais» ou uma lista, vão para `semPiramide` e a ficha mostra «Notas principais». Nunca se reparte por camadas o que a marca não repartiu.
- As notas com origem («bergamota da Calábria») ficam com o nome genérico; a origem pode ir para o resumo.

## Resumo

Duas a três frases nossas sobre o perfil olfativo, a partir das notas oficiais. Sem slogans, superlativos nem frases da marca. A fonte do resumo é a página da marca lida.

## Ids

- Marca: `dior`; linha: `sauvage`; perfume: `dior-sauvage-edt`; tamanho: `dior-sauvage-edt-100`, `dior-sauvage-edt-recarga-300`.
- Concentrações diferentes da mesma linha são perfumes diferentes (`dior-sauvage-edt`, `dior-sauvage-edp`).
- Só minúsculas, algarismos e hífenes.
- Formato do tamanho: `recarregavel` só quando a página diz que aquele frasco é recarregável; `recarga` para a recarga; nos outros casos `normal`. Coffrets, produtos de corpo e tamanhos que só aparecem em texto solto (sem estarem à venda na página) não entram.

## Exemplo de ficheiro de perfume

```json
{
  "id": "marca-linha-edp",
  "marcaId": "marca",
  "linhaId": "linha",
  "nome": "Linha",
  "concentracao": "eau_de_parfum",
  "genero": "masculino",
  "estado": "verificado",
  "descricao": { "texto": "Resumo nosso.", "fonte": { "url": "https://marca.example/produto", "consultadaEm": "2026-12-14", "tipo": "marca_oficial" } },
  "familia": { "id": "amadeirada", "fonte": { "url": "https://marca.example/produto", "consultadaEm": "2026-12-14", "tipo": "marca_oficial" } },
  "notas": { "saida": ["bergamota"], "coracao": ["lavanda"], "fundo": ["ambroxan"], "semPiramide": [], "fonte": { "url": "https://marca.example/produto", "consultadaEm": "2026-12-14", "tipo": "marca_oficial" } },
  "variantes": [
    { "id": "marca-linha-edp-100", "volumeMl": 100, "formato": "normal", "fonte": { "url": "https://marca.example/produto", "consultadaEm": "2026-12-14", "tipo": "marca_oficial" } }
  ]
}
```

(Os valores acima são ilustrativos; um perfume real tem os dados da sua fonte.)

## Acrescentar ou corrigir um perfume

**Pelo GitHub (site ou app):**
1. Abre o repositório `perfume-advisor` e entra em `dados/catalogo/perfumes/<marca>/`.
2. Para corrigir, abre o ficheiro e escolhe editar (ícone do lápis). Para acrescentar, «Add file → Create new file», com o nome `<id>.json`, seguindo o exemplo acima.
3. Se usares uma nota, marca ou linha nova, acrescenta-a também ao ficheiro respetivo.
4. Grava («Commit changes») diretamente no ramo `main`. A verificação automática valida os dados: se algo estiver errado, a publicação não acontece e o erro aparece no separador «Actions», com o ficheiro e o campo.
5. Se tudo estiver certo, o site atualiza-se sozinho em poucos minutos.

**Ou pede-me:** diz-me o perfume e, se tiveres, a página oficial. Eu leio a fonte, preencho o ficheiro e valido.

Para tirar um perfume da app sem o apagar, muda `"estado"` para `"rascunho"`.

## Por verificar

Perfumes da lista inicial que ainda não puderam ser verificados (e por isso não estão na app):

| Perfume | Motivo (consulta de 14 e 15/12/2026) |
|---|---|
| Dolce&Gabbana K by Dolce&Gabbana Eau de Toilette | A página da marca (Itália) tem a pirâmide e os perfumistas, mas nenhum tamanho; a página da Douglas também não mostra tamanhos e a Notino não tem o produto. Falta pelo menos um tamanho confirmado. |
| Cartier Pasha de Cartier Édition Noire Sport | As páginas da marca (EUA e Lituânia) só falam em «notas cítricas, marinhas e frutadas» e num acorde de feto, sem notas concretas nem tamanhos; as perfumarias portuguesas consultadas não têm o produto. |
| Bvlgari Eau Parfumée au Thé Vert | A página da marca (EUA) tem as notas, a família e o perfumista, mas nenhum tamanho; a página portuguesa não abriu e as perfumarias portuguesas consultadas não mostraram o produto. |
| Le Labo Santal 33 Eau de Parfum | A página da marca tem a descrição e as notas, mas o seletor de tamanhos não aparece (só ligações para recargas de 50 e 100 ml); a Notino e a Douglas não têm o produto. |
| Juliette Has a Gun Not a Perfume | A página da marca não indica género nem concentração e só refere tamanhos em texto solto; a Notino vende-o como «Eau de Parfum para mulheres», o que contraria a lista (unissexo). Falta confirmar o género. |
