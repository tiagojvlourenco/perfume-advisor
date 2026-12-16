# Lojas

Ficha de cada loja: o que os termos dizem, o que o robots.txt permite, que dados a página de produto publica e a decisão tomada. A configuração que o serviço usa está em `dados/lojas.json`; este documento explica-a.

**Regras:**
- Uma loja só tem verificação automática (`conector: "pagina_produto"`) depois de lidos os termos, e só se os termos não a proibirem.
- Se os termos proibirem o acesso automático, a loja fica com `conector: "manual"`: os preços só entram à mão, em `dados/precos/manuais.json`.
- O serviço lê o robots.txt de cada loja em cada ciclo (cópia de 24 horas). Uma página proibida nunca é pedida e fica com «proibido pelo robots.txt».
- O serviço identifica-se como `PerfumeAdvisor/1.0 (verificação diária de preços para uso pessoal)`. Não usa cookies nem sessões e nunca contorna bloqueios: um bloqueio pausa a loja durante 24 horas.
- Os termos são revistos de novo quando uma loja muda o site ou passa a bloquear pedidos, e pelo menos uma vez por ano. A data fica em `termos.revistosEm`.

## Resumo

| Loja | Decisão | Termos (lidos a 16/12/2026) | robots.txt (páginas de produto) | Dados na página | Vaga |
|---|---|---|---|---|---|
| Primor | Verificação automática | Nada sobre acesso automático | Permitidas | Preço, disponibilidade, EAN e volume por tamanho | 1.ª |
| Notino | Verificação automática | Nada sobre acesso automático | Permitidas | Preço e disponibilidade por tamanho; EAN do tamanho da ligação | 1.ª |
| Perfumes & Companhia | Verificação automática | Nada sobre acesso automático | Permitidas | Preço, disponibilidade e EAN; uma ligação por tamanho | 1.ª |
| Douglas | **Só preços manuais** | **Proíbem meios automáticos** | Permitidas | Preço e EAN | 1.ª |
| Sephora | Inativa | Por ler | Permitidas | Não testado | 2.ª |
| El Corte Inglés | Inativa | Por ler | Permitidas | Não testado | 2.ª |
| Wells | Inativa | Por ler | Permitidas | Não testado | 2.ª |

As três lojas com verificação automática ainda dependem do teste real (Tarefa 12). Só esse teste mostra se as lojas aceitam pedidos vindos do Cloudflare e se a leitura cabe no limite gratuito. O resultado fica na secção «Teste real», no fim deste documento.

## Primor

- **Termos:** [Condições Gerais](https://pt.primor.eu/pt_pt/condicoes-gerais), lidas a 16/12/2026. A loja é operada pela Sentimental Journey Unipessoal Lda.
  - As condições «aplicam-se aos serviços disponibilizados no nosso site […] sendo vinculativas para os Utilizadores no que respeita à utilização da nossa Plataforma e às compras realizadas na mesma».
  - Não têm nenhuma cláusula sobre acesso automático, robôs, extração de dados ou reprodução de conteúdos.
  - Sobre preços: «O desconto autoaplicado (ou PVP: Preço de Venda ao Público) é o preço final que pagas como consumidor». O leitor usa o PVP, nunca o PVR (preço recomendado pelo fornecedor).
- **robots.txt:** `https://pt.primor.eu/robots.txt`, lido a 16/12/2026 (cópia em `core/precos/testes/robots/primor.txt`).
  - As páginas de produto são permitidas.
  - São proibidos a pesquisa (`query=`, `search_query=`), as ordenações (`orderby=`), o carrinho, o checkout, a conta e a lista de desejos.
  - A Fase 0 leu `https://www.primor.eu/robots.txt` a 13/12/2026, com as mesmas conclusões.
- **Dados na página:** preço e disponibilidade de cada tamanho; EAN e volume de cada tamanho num segundo bloco (GS1). Testado a 15/12/2026 com o CK One.
- **Decisão:** verificação automática (`pagina_produto`), ativa.
- **Portes:** «Portugal Continental: 2.95€ - GRÁTIS para encomendas acima de 25€» (condições gerais, 16/12/2026).

## Notino

- **Termos:** [Condições gerais](https://www.notino.pt/condices-gerais/), lidas a 16/12/2026. A loja é operada pela Notino Italia s.r.l.
  - Li a versão em página. A própria página diz que o [PDF](https://i.notino.com/files/15/condicoes_gerais_pt.pdf) é a versão para descarregar dos mesmos termos.
  - Os termos «abrangem principalmente a compra de bens na nossa loja online».
  - Não têm nenhuma cláusula sobre acesso automático, robôs, extração de dados ou reprodução de conteúdos.
  - A pesquisa no site (16/12/2026) não encontrou termos de utilização do site em separado. Encontrou só os do clube MyNotino, que tratam de vantagens de clientes.
- **robots.txt:** `https://www.notino.pt/robots.txt`, lido a 16/12/2026 (cópia em `core/precos/testes/robots/notino.txt`).
  - As páginas de produto são permitidas a qualquer robô.
  - São proibidos `/api/`, as imagens, o carrinho, o checkout, a conta e os filtros de pesquisa.
  - Também lido na Fase 0, a 13/12/2026.
- **Dados na página:** preço e disponibilidade de cada tamanho; EAN do tamanho da ligação. Testado a 15/12/2026 com o Un Jardin sur le Nil.
- **Decisão:** verificação automática (`pagina_produto`), ativa.
- **Portes:** não consultados.

## Perfumes & Companhia

- **Termos:** [Termos & Condições e Proteção de Dados](https://www.perfumesecompanhia.pt/pt/termos-e-condicoes.html) e [Termos & Condições Registo de Cliente](https://www.perfumesecompanhia.pt/pt/termos-condicoes-registo.html), lidos a 16/12/2026.
  - A primeira página junta as condições gerais (envios, pagamentos, trocas e devoluções, preços, promoções), os termos do programa LikeMe, a política de privacidade e a de cookies. A segunda trata do registo de clientes e dos dados pessoais.
  - Não encontrei um aviso legal em separado.
  - Nenhum destes textos tem cláusulas sobre acesso automático, robôs, extração de dados ou reprodução de conteúdos.
- **robots.txt:** `https://www.perfumesecompanhia.pt/robots.txt`, lido a 15/12/2026 (cópia em `core/precos/testes/robots/perfumes-companhia.txt`). As páginas de produto são permitidas; a pesquisa é proibida.
- **Dados na página:** preço, disponibilidade e EAN, com uma ligação por tamanho. Testado a 15/12/2026 com o Sauvage Eau de Parfum.
- **Decisão:** verificação automática (`pagina_produto`), ativa.
- **Portes:** envio normal para Portugal continental «Custo: 3€ (0€ acima de 35€)» (termos, 16/12/2026).

## Douglas

- **Termos:** [Termos e condições de utilização](https://www.douglas.pt/termos-e-condicoes-de-utilizacao/), lidos a 16/12/2026. O site é explorado pela Perfumaria Douglas Portugal, Lda.
  - Cláusula 7: o utilizador declara que «Não utilizará _software_ ou outros mecanismos automáticos ou manuais para copiar ou aceder ao controlo do _Website_ ou do seu conteúdo».
  - Cláusula 6: o conteúdo pode ser guardado para uso pessoal e não comercial «em formato eletrónico no disco (mas não num servidor nem num dispositivo de memória conectado à Internet)».
  - Na Fase 0 vimos também que os termos do programa de afiliados proíbem usar os dados de produto no Google Merchant Center.
- **robots.txt:** `https://www.douglas.pt/robots.txt`, lido a 13/12/2026. As páginas de produto são permitidas; são proibidos `/compare`, `/listing` e os parâmetros de pesquisa.
- **Dados na página:** preço e EAN em microdados schema.org e Open Graph. Testado a 13/12/2026 com o Sauvage Eau de Toilette.
- **Decisão:** **só preços manuais** (`manual`). O serviço leria as páginas com um programa e guardaria os preços num servidor, o que estas duas cláusulas proíbem.
  - O leitor de páginas da Douglas (Tarefa 3) fica no código, mas não é usado.
  - O teste real (Tarefa 12) não lê a Douglas; um teste confirma que o teste real só lê lojas com verificação automática.
- **Portes:** «Entrega gratuita a partir de 35€» (descrição do próprio site, 16/12/2026).

## Sephora (2.ª vaga)

- **Termos:** por ler.
- **robots.txt:** lido a 15/12/2026 (cópia em `core/precos/testes/robots/sephora.txt`). Permite as páginas de produto, com exceções: a página do N°5 Eau de Parfum é proibida.
- **Dados na página:** não testado.
- **Decisão:** inativa, com preços manuais, até os termos serem lidos e uma página ser testada.

## El Corte Inglés (2.ª vaga)

- **Termos:** por ler.
- **robots.txt:** lido a 15/12/2026 (cópia em `core/precos/testes/robots/el-corte-ingles.txt`). Permite as páginas de produto; proíbe `/api` e os endereços com `price::`.
- **Dados na página:** não testado.
- **Decisão:** inativa, com preços manuais, até os termos serem lidos e uma página ser testada.

## Wells (2.ª vaga)

- **Termos:** por ler.
- **robots.txt:** lido a 15/12/2026 (cópia em `core/precos/testes/robots/wells.txt`). Permite as páginas de produto; proíbe a pesquisa.
- **Dados na página:** não testado.
- **Decisão:** inativa, com preços manuais, até os termos serem lidos e uma página ser testada.

## Teste real

Por fazer (Tarefa 12). O teste lê uma página fixa da Primor, da Notino e da Perfumes & Companhia a partir do Cloudflare. Mede se a loja responde, se a página chega completa e se a leitura cabe no limite gratuito de CPU.
