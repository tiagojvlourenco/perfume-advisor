# Fase 3 — Preços: desenho

Data: 15/12/2026. Aprovado pelo utilizador a 15/12/2026 («Sim aprovo»). Abordagem escolhida a 15/12: custo zero («Quero algo que seja gratuito»), mantendo a recolha no Cloudflare (opção B da arquitetura, escolhida a 13/12).

## 1. Intenção

Mostrar, para cada tamanho de cada perfume do catálogo, preços reais das lojas que vendem em Portugal. Cada preço vem com a loja, a data e a hora da última verificação bem-sucedida, o preço por ml, a disponibilidade e a ligação direta. Os preços são recolhidos automaticamente uma vez por dia, a custo zero.

Princípio que manda em tudo: um preço só aparece como atual se a última consulta correu bem e se a página corresponde mesmo àquele tamanho. Na dúvida, a app diz que não sabe.

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**
- Recolha automática diária nas lojas da 1.ª vaga (secção 5), sem intervenção do utilizador.
- Na ficha: tabela por tamanho com loja, preço, preço por ml, disponibilidade, estado, data da última verificação e ligação; «Melhor preço»; histórico.
- Comparar: a melhor oferta de cada tamanho e as maiores descidas de preço.
- Início: até 3 descidas de preço recentes (só preços atualizados e confirmados).
- Gestão: estado da recolha loja a loja, erros, páginas por confirmar e «Atualizar agora».
- Aviso visível quando os preços deixam de ser atualizados.
- Preços manuais continuam possíveis e aparecem marcados como «Manual».

**Não objetivos (ficam para depois)**
- Feeds de afiliados (Awin, CJ): exigem um site promocional público.
- Alertas de preço e notificações (Fase 5).
- Lojas da 2.ª vaga, até cada uma passar no teste da secção 7.
- Portes de envio na comparação: ficam só como nota da loja.
- Preços de cartão de cliente, cupões e promoções que exijam sessão iniciada.
- Adicionar páginas de lojas a partir da app: por agora, pede-se ao Claude ou edita-se no GitHub.

**Antiobjetivos (falhanço mesmo que «funcione»)**
- Mostrar como atual um preço cuja última consulta falhou.
- Comparar tamanhos, concentrações ou formatos diferentes (coffrets, testers, recargas) como se fossem o mesmo produto.
- Contar para o «Melhor preço» uma oferta não confirmada, desatualizada, esgotada ou em quarentena.
- Contornar bloqueios, desafios anti-robô ou o robots.txt; usar sessões, cookies ou identidades falsas.
- Pôr dados pessoais no repositório público ou nos pedidos às lojas.
- Copiar páginas inteiras das lojas para o repositório.

## 3. Restrições

- Regras da especificação: sem dados inventados, sem *scraping* que viole termos ou proteções, credenciais só no servidor, histórico só com observações válidas, sem consultas desnecessárias, mostrar sempre a última atualização efetiva.
- **Custo zero.** Tudo no plano gratuito do Cloudflare (Workers e D1) e do GitHub.
- **Limites do plano gratuito do Cloudflare** (documentação oficial, consultada a 15/12/2026):
  - 10 ms de processamento (CPU) por execução, tanto agendada como por pedido; a espera pela rede não conta;
  - 50 pedidos de saída por execução; 15 minutos de duração máxima por execução agendada;
  - 5 tarefas agendadas por conta, com granularidade mínima de 1 minuto, em hora UTC;
  - 100 000 pedidos por dia;
  - base de dados D1: 5 milhões de linhas lidas e 100 000 linhas escritas por dia, 5 GB, 10 bases.
- **Medição feita a 15/12** (Node, mesmas páginas): extrair os dados estruturados de uma página inteira custa cerca de 5,2 ms na Primor (1,7 MB), 2,1 ms na Perfumes & Companhia (1,2 MB) e 0,8 ms na Notino (0,5 MB). Os dados de produto aparecem a 31 %, 3 % e 25 % da página, respetivamente. Se a leitura parar aí, o custo estimado desce para cerca de 1,6 ms, 0,1 ms e 0,2 ms. Falta saber quanto custam, dentro do Cloudflare, a descompressão e a ligação segura: só o teste da secção 7 o diz.
- **Termos das GitHub Actions:** a recolha não pode correr lá (zona cinzenta, ARQUITETURA §6). As Actions continuam só a validar e publicar o site.
- **Rede deste ambiente:** o Claude não consegue contactar as lojas nem o Cloudflare diretamente; só o GitHub e a Firecrawl. Tudo o que o Claude precisa de saber da recolha tem de chegar por ficheiros no repositório.
- Repositório público: nada de pessoal nos dados nem nos pedidos. O identificador enviado às lojas é honesto mas não inclui o nome nem a conta do utilizador.

## 4. Abordagens consideradas

| | Abordagem | A favor | Contra |
|---|---|---|---|
| A | Cloudflare pago (a partir de 5 USD/mês): uma execução diária faz tudo | A mais simples; folga larga (30 s de CPU, 10 000 pedidos) | Custa dinheiro. **Rejeitada pelo utilizador** |
| B | **Cloudflare gratuito: uma execução por minuto, cada uma com 1 ou 2 páginas**, resultados numa base D1 gratuita e publicação diária no GitHub | 0 €; não depende do Mac; o código publica-se sozinho a partir do repositório | Mais peças; o limite de 10 ms obriga a ler só o necessário de cada página; viabilidade só confirmada com um teste real |
| C | Tarefa agendada no Mac | 0 €; ligação doméstica, menos bloqueada; sem limites de CPU | Só recolhe nos dias em que o Mac está ligado |

**Escolhida: B**, condicionada ao teste da secção 7. Se o teste falhar (CPU ou bloqueios), a recolha passa para C, reaproveitando a mesma lógica de leitura (secção 6.2), e volta-se a falar antes de avançar.

## 5. Lojas

| Loja | robots.txt (páginas de produto) | Preço e EAN na página | Termos de utilização | Vaga |
|---|---|---|---|---|
| Primor | Permitidas; pesquisa e filtros proibidos | Sim: preço e disponibilidade por tamanho; EAN e volume por tamanho num segundo bloco (GS1). Testado a 15/12 (CK One) | Por ler | 1.ª |
| Notino | Permitidas; proíbe `/api/` e imagens | Sim: preço e disponibilidade de cada tamanho; EAN do tamanho da ligação. Testado a 15/12 (Un Jardin sur le Nil) | Condições gerais PT (PDF) por ler | 1.ª |
| Perfumes & Companhia | Permitidas; pesquisa proibida | Sim: preço, disponibilidade e EAN, uma ligação por tamanho. Testado a 15/12 (Sauvage EDP) | Condições de venda lidas: nada sobre acesso automático. Aviso legal por encontrar | 1.ª |
| Douglas | Permitidas | Sim: preço e EAN (Fase 0, 13/12, Sauvage EDT) | Por ler | 1.ª |
| Sephora | Permitidas | Não testado | Por ler | 2.ª |
| El Corte Inglés | Permitidas; proíbe `/api` e `price::` | Não testado | Por ler | 2.ª |
| Wells | Permitidas; pesquisa proibida | Não testado | Por ler | 2.ª |

Uma loja só é ativada depois de lidos os termos de utilização. Se os termos proibirem o acesso automático, a loja fica só com preços manuais. Na Primor, é preciso confirmar que o preço dos dados estruturados é o PVP que um cliente paga, e não o PVR.

## 6. Como funciona

### 6.1 Peças

- **Serviço de recolha** (pasta `recolha/`, um Cloudflare Worker em TypeScript): corre todos os minutos e responde a dois pedidos protegidos (6.9). O Cloudflare publica-o sozinho a partir do ramo `main`, pela integração com o GitHub.
- **Base D1** (gratuita, no Cloudflare): estado de cada oferta, episódios de histórico, estado de cada loja, cópia diária do robots.txt e registo das execuções. É a memória entre execuções; não é a fonte da verdade publicada.
- **Repositório:** continua a ser a fonte da verdade. O serviço lê `dados/lojas.json`, `dados/ofertas.json` e, do catálogo, os tamanhos e EAN das variantes. Escreve **apenas** `dados/precos/` (exceto `manuais.json`), `dados/execucoes/` e `dados/descoberta/resultado.json`.
- **Lógica comum** em `core/precos/` (funções puras, testadas em Vitest), usada pelo serviço e pela app: extrair dados estruturados, interpretar ofertas, confirmar a variante, validar, detetar anomalias, gerir episódios, calcular estados e o melhor preço.

### 6.2 Ciclo de cada minuto

Cada execução faz uma só destas coisas, por esta ordem de prioridade:
1. **Sincronizar** (uma vez por dia, antes do ciclo, e depois de cada alteração às ofertas): copia lojas, ofertas e variantes do ramo `main` para a D1.
2. **Publicar** quando a fila esvazia e houve pelo menos uma observação desde a última publicação. Isto acontece no fim do ciclo diário e uns minutos depois de uma atualização manual. Se, às 10:00 de Lisboa, o ciclo ainda não tiver acabado, publica na mesma o que já tiver. Grava os ficheiros no GitHub (6.8).
3. **Ler o robots.txt** de uma loja, se a cópia tiver mais de 24 horas.
4. **Verificar páginas:** escolhe até N ofertas devidas, de lojas diferentes. N é 1 ou 2, fixado pelo teste.

Regras de cortesia:
- No máximo um pedido por loja por minuto.
- O ciclo diário começa às 03:00 de Lisboa. Uma oferta fica devida quando a última tentativa foi antes das 03:00 desse dia. Uma atualização manual torna-a devida de imediato, mas não muda a hora do ciclo seguinte. O agendamento do Cloudflare é em UTC, por isso a hora de Lisboa calcula-se no código, com a hora de verão. O `intervaloHoras` da loja só entra no cálculo dos estados (6.6).
- Ofertas com a mesma ligação (a Primor tem todos os tamanhos numa só página) são lidas com um único pedido. Na Notino, cada tamanho tem a sua ligação: é essa que confirma o EAN.

Com cerca de 250 páginas e 2 por minuto, o ciclo demora cerca de 2 horas. As execuções sem nada para fazer só leem a D1.

### 6.3 Ler uma página

- Pedido simples, sem cookies nem JavaScript, com identificação honesta: `PerfumeAdvisor/1.0 (verificação diária de preços para uso pessoal)`. Aceita `pt-PT`, segue no máximo 3 redirecionamentos e desiste ao fim de 20 segundos.
- O corpo é lido aos pedaços e a leitura para assim que aparecem os blocos de que a loja precisa, ou aos 2 MB.
- Cada loja tem um leitor pequeno (`core/precos/lojas/<loja>.ts`) que diz que blocos procurar e como os interpretar:
  - Primor: produto + bloco GS1;
  - Notino e Perfumes & Companhia: produto;
  - Douglas: microdados ou Open Graph.
- **Resultados:**
  - 403, 429 ou página de desafio → `bloqueado`. A loja fica em pausa 24 horas e não se repete o pedido.
  - 404 ou 410 → `erro_http`, e a oferta fica marcada como ligação partida, para nova descoberta.
  - 5xx ou tempo esgotado → `erro_http`, com no máximo 2 novas tentativas, espaçadas de pelo menos 15 minutos.
  - Página sem os dados esperados → `erro_leitura`. Três erros de leitura seguidos na mesma loja marcam o leitor como «Precisa de revisão».

### 6.4 Confirmar que é o mesmo produto

- Uma oferta liga uma variante do catálogo (perfume com concentração, volume e formato) a uma loja e a uma ligação.
- A página tem de dar o preço em EUR, a disponibilidade e algo que identifique o tamanho.
  - Se a variante tem EAN no catálogo, o EAN da página tem de coincidir. Caso contrário, o estado é `variante_nao_confirmada`.
  - Coffret, tester, miniatura e recarga só correspondem a variantes desse formato.
- O EAN chega ao catálogo na descoberta (6.10): o primeiro EAN lido numa página cujo volume e concentração coincidem fica registado na variante, com a loja e a data como fonte.
- Se outra loja mostrar um EAN diferente para o mesmo tamanho, a oferta fica «Fonte não verificada» até revisão. Na revisão, pode ser confirmada à mão (`confirmadaPor: manual`).
- Os EAN são normalizados para 13 dígitos (a Primor publica-os com um zero à esquerda) e validados pelo dígito de controlo.

### 6.5 Preço e validação

- Conta o preço final com IVA que um cliente sem sessão iniciada paga, nunca o preço de referência riscado.
- Considera-se erro de leitura um preço fora do intervalo 1–2000 € ou sem moeda EUR.
- **Quarentena:** um preço abaixo de 50 % ou acima de 200 % do último preço válido da mesma oferta, ou um preço por ml abaixo de metade da mediana das outras lojas para a mesma variante. A oferta é relida no ciclo seguinte; se o preço se repetir, é aceite. Até lá, conta como «Erro na consulta» e mostra o último preço válido.
- Uma observação só é válida se o estado for `ok`. Só observações válidas mexem no preço atual e no histórico.

### 6.6 Estados (calculados no aparelho, nunca gravados)

| Estado | Quando | O que a app mostra |
|---|---|---|
| Atualizado | Última tentativa `ok` e última verificação bem-sucedida há menos de 1,5 × o intervalo da loja (36 h por defeito) | Preço, data e hora |
| Desatualizado | Última verificação bem-sucedida há mais do que isso | Preço esbatido, «Verificado a dd/mm» |
| Indisponível | `ok`, mas esgotado | «Esgotado», com a data |
| Erro na consulta | Última tentativa diferente de `ok` (inclui quarentena e bloqueio) | Último preço válido esbatido, a data e o motivo |
| Fonte não verificada | `variante_nao_confirmada`, ou loja sem termos revistos | Sem preço comparável |
| Manual | Preço de `manuais.json` | «Inserido manualmente a dd/mm»; passa a Desatualizado ao fim de 7 dias |

Como o estado é calculado a partir das datas, os dados guardados para uso sem rede nunca parecem mais recentes do que são.

**Melhor preço:** só para a mesma variante, e só entre ofertas Atualizadas, disponíveis, confirmadas e fora de quarentena. Mostra também o preço por ml.

### 6.7 Histórico

- Por episódios: há uma linha nova só quando o preço ou a disponibilidade mudam. Uma verificação igual à anterior não acrescenta nada.
- Fica na D1 e é publicado em `dados/precos/historico/AAAA.jsonl` (um ficheiro por ano, regenerado na publicação).
- Na ficha, cada tamanho tem o histórico das suas ofertas: as mudanças com data e o mínimo dos últimos 90 dias. Pode ser um gráfico simples ou uma lista.

### 6.8 Publicação

Faz um único *commit* por publicação, através da API do GitHub (cerca de 7 pedidos), com:
- `dados/precos/atual.json`, com a data da publicação;
- o ficheiro de histórico do ano;
- `dados/execucoes/AAAA-MM.jsonl`: resumo do ciclo, com início, fim, páginas, e `ok`, erros e bloqueios por loja.

Se o `main` tiver avançado entretanto, tenta de novo na execução seguinte. A verificação do GitHub valida os dados antes de publicar o site, como hoje. Se a validação falhar, o site fica com os preços anteriores, que passam a «Desatualizado» com o tempo.

O token do GitHub tem acesso só a este repositório, apenas com a permissão de conteúdos, e fica guardado como segredo no Cloudflare.

### 6.9 Atualização manual e gestão

O serviço aceita dois pedidos, ambos com uma chave secreta:
- `POST /atualizar`: põe todas as ofertas como devidas. No máximo uma vez por hora. Demora cerca de 1 a 2 horas.
- `POST /atualizar?perfume=<id>`: só as ofertas desse perfume, no máximo de 5 em 5 minutos. Demora poucos minutos.

O serviço só aceita estes pedidos a partir do endereço do site.

**Gestão** (Definições → Gestão; o ecrã é visível, mas as ações exigem a chave):
- data da última publicação e do último ciclo, e estado de cada loja (ativa, em pausa até…, bloqueada, «Precisa de revisão»);
- ofertas com erro, ligações partidas e páginas por confirmar;
- botão «Atualizar agora». Na ficha, aparece também «Atualizar preços deste perfume», se a chave estiver guardada.
- A chave é escrita uma vez e guardada só nesse aparelho, com a opção «Esquecer chave». Só serve para pedir atualizações; não dá acesso a mais nada.

**Aviso de falha:** se a última publicação tiver mais de 36 horas, o Início, Comparar e a ficha mostram «Os preços não são atualizados desde dd/mm». Não há notificações por e-mail nem push nesta fase.

### 6.10 Descoberta das páginas (uma vez, e depois só para o que falhar)

O plano gratuito não aguenta ler as listas de páginas das lojas para os motores de pesquisa: são grandes demais para 10 ms. Por isso:
1. O Claude faz uma pesquisa por perfume, restrita às lojas da 1.ª vaga, através da Firecrawl. São cerca de 55 pesquisas, estimadas em 55 a 110 créditos da conta Firecrawl do utilizador, gastos uma vez. Os resultados vão para `dados/descoberta/candidatos.json`.
2. O serviço verifica os candidatos nas execuções normais: lê a página, confere concentração e volume, e lê o EAN. Publica o resultado em `dados/descoberta/resultado.json`.
3. O Claude revê o resultado e grava:
   - `dados/ofertas.json`, com origem automática e confirmação por EAN;
   - os EAN no catálogo, com fonte.
   Os casos duvidosos ficam na lista «Por confirmar» da gestão.
4. Ligações partidas e perfumes novos repetem só os passos 1 a 3, para esses casos.

### 6.11 Ecrãs

Ficha, secção Preços (valores inventados, só para mostrar o aspeto):

```
Eau de Parfum · 100 ml            Melhor preço 00,00 € · 0,00 €/ml
Loja A   00,00 €  0,00 €/ml  Disponível  Atualizado · 15/12 06:12  ›
Loja B   00,00 €  0,00 €/ml  Esgotado    Indisponível              ›
Loja C   —                               Erro na consulta · último preço a 12/12
                                         Histórico ▾
```

**Comparar:**
- lista dos perfumes com pelo menos um preço confirmado;
- por tamanho: o melhor preço, a loja, o preço por ml e a variação desde a observação anterior;
- ordenação por maior descida, menor preço por ml ou nome.

**Início:** cartão «Descidas de preço» com até 3 entradas e ligação para Comparar.

## 7. Passo 0: teste real (portão)

Antes de construir o serviço completo:

**O utilizador faz, com guia passo a passo:**
1. Criar uma conta gratuita no Cloudflare.
2. Criar a base D1 `perfume-advisor` e dizer o identificador ao Claude (não é segredo).
3. Ligar o repositório ao Worker pela integração com o GitHub.
4. Criar o token do GitHub (só este repositório, permissão de conteúdos) e a chave de atualização. Guardar os dois como segredos do Worker.

**Versão de teste do serviço:**
- lê uma página conhecida de cada loja da 1.ª vaga, primeiro com 1, depois com 2 e 3 páginas por execução;
- regista, por loja, o código HTTP, os bytes lidos e se obteve preço, disponibilidade, volume e EAN;
- publica `dados/execucoes/sonda.json`.

O Worker não consegue medir o próprio tempo de CPU. Por isso, uma execução que excede o limite simplesmente não regista o seu resultado, e essa falta é a medida.

**Decisões a partir do teste:**
- N para 6.2;
- lojas que bloqueiam passam a preço manual;
- lojas cuja leitura não cabe em 10 ms mesmo com N = 1 ficam de fora, ou a recolha passa para o Mac (abordagem C), depois de falar com o utilizador;
- na Primor, confirmar se o preço é PVP ou PVR.

Também a confirmar no passo 0: se a publicação automática a partir do GitHub está incluída no plano gratuito do Cloudflare, e com que limites.

## 8. Testes

- **Unitários (Vitest), em `core/precos/`:** extração e interpretação com amostras reais reduzidas aos blocos de dados estruturados (com URL e data de origem); páginas de desafio e vazias; tamanhos repetidos; coffret; preço como texto com vírgula; moeda em falta; esgotado; EAN com zero à esquerda e com dígito de controlo errado; quarentena; episódios; estados na fronteira das 36 h e dos 7 dias; melhor preço com empates e com ofertas excluídas.
- **Serviço:** a lógica do ciclo é testada com o acesso à rede e à base de dados substituídos por versões em memória, sem dependências novas para isso. Um teste de fumo com o Worker real só se for barato de montar.
- **Contrato de dados:** os novos ficheiros (`historico`, `execucoes`, `descoberta`) têm esquema e entram em `dados:validar`.
- **E2E (Playwright):** ficha com preços de teste em todos os estados; Comparar; aviso de falha; Gestão sem chave.
- Dados de teste nunca entram nos dados publicados (regra já em vigor).

## 9. Custos

- 0 € por mês: Cloudflare gratuito e GitHub gratuito.
- Créditos Firecrawl da conta do utilizador, gastos uma vez:
  - leitura dos termos das lojas: cerca de 10 a 20;
  - descoberta das páginas: cerca de 55 a 110;
  - depois, só para ligações partidas e perfumes novos.

## 10. Riscos

| Risco | Resposta |
|---|---|
| A leitura não cabe em 10 ms | Teste do passo 0; parar a leitura cedo; se não chegar, a loja passa a manual ou a recolha vai para o Mac |
| Lojas bloqueiam os servidores do Cloudflare | Teste do passo 0; sem contornar; loja passa a manual |
| A loja muda a estrutura da página | Erros de leitura marcam o leitor «Precisa de revisão» e aparecem na Gestão |
| O token do GitHub expira | Data de validade registada em `docs/OPERACAO.md`; sem publicação, o aviso das 36 h aparece na app |
| O Cloudflare muda o plano gratuito | Lógica isolada em `core/precos/`, reaproveitável no Mac |
| Hora de verão (o agendamento é em UTC) | O ciclo é definido por «ofertas devidas», não por uma hora exata; só a hora de início muda uma hora |
| Um *commit* por dia polui o histórico do Git | Aceitável; as mensagens são fixas e identificáveis |

## 11. O que fica ao critério de quem implementa

- Esquema exato das tabelas D1 e dos novos ficheiros. Requisito: cada EAN do catálogo guarda a sua fonte e data.
- Forma do histórico na ficha (gráfico simples ou lista).
- Textos das mensagens, dentro do tom da app.
- Pormenores do espaçamento das novas tentativas, dentro dos limites da secção 6.3.
- De onde o serviço lê os ficheiros do repositório (API do GitHub ou ficheiros públicos do ramo `main`) e onde a app guarda o endereço do serviço.

## 12. Documentação a atualizar

- `docs/ARQUITETURA.md` §6: plano gratuito, ciclo por minuto, D1 e ficheiros escritos pelo serviço.
- `docs/OPERACAO.md`: configuração do Cloudflare, segredos, validade do token e como pedir uma atualização.
- `docs/LOJAS.md` (novo): estado de cada loja, termos lidos e data, robots.txt e resultado do teste.
- `README.md`: linha da Fase 3.
