# Perfume Advisor

App pessoal (PWA) para descobrir, organizar, recomendar e comparar perfumes masculinos, femininos e unissexo, com preços de lojas que vendem em Portugal.

- Mercado: Portugal · Idioma: português europeu · Moeda: EUR
- Dispositivos: iPhone e Mac (PWA instalável)
- Utilizador: um só (uso pessoal)
- Arquitetura: tudo no GitHub (código, dados em ficheiros e site no GitHub Pages), sem servidor próprio · custo 0 €

Princípio: menos funcionalidades com informação fiável, em vez de muitas funcionalidades com dados incorretos. Nenhum preço, nota olfativa ou característica é inventado; o que não tiver fonte aparece como «Informação não disponível».

Este repositório é público: contém só código e dados públicos por natureza (catálogo, lojas, preços). Os dados pessoais (favoritos, coleção, preferências, alertas) ficam apenas no aparelho de quem usa a app.

## Documentação

- [Arquitetura](docs/ARQUITETURA.md): a arquitetura em vigor
- [Fase 0](docs/FASE-0.md): investigação de fontes de dados, lojas, motores de recomendação, design e riscos
- [Operação](docs/OPERACAO.md): comandos, dados, publicação automática, os dois passos manuais e instalação no iPhone
- [Catálogo](docs/CATALOGO.md): fontes aceites para cada dado, famílias olfativas, como acrescentar ou corrigir um perfume e o que ficou por verificar

## Estado

Site: <https://tiagojvlourenco.github.io/perfume-advisor/> (disponível depois dos dois passos manuais descritos em [Operação](docs/OPERACAO.md)).

| Fase | Estado |
|---|---|
| 0. Investigação e arquitetura | Concluída |
| 1. Fundação | Concluída: PWA instalável, navegação, tema claro e escuro, contrato de dados validado, funcionamento offline e publicação automática |
| 2. Catálogo | Concluída: 55 perfumes verificados com fonte para cada dado, pesquisa tolerante a acentos e pequenos erros, filtros combináveis, ordenação e ficha de cada perfume |
| 3. Preços | — |
| 4. Inteligência | — |
| 5. Personalização | — |
| 6. Polimento e auditoria | — |

Este projeto é independente da Evolve: repositório e site próprios.
