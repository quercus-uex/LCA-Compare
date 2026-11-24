---
sidebar_label: 'Comparador'
sidebar_position: 3
---

# Comparador

O comparador responde a perguntas como «o meu tomate tem mais impacto do que a média da minha província?». Para isso
confronta dois conjuntos de culturas:

- **Referência**: a linha de base com que se compara. É obrigatória.
- **Alvo**: o que quer avaliar. É opcional: se não o definir, verá apenas os valores médios da referência.

Abra-o em **Comparador**, na barra de navegação. Também pode chegar lá com parte do trabalho feito:

- A partir de uma parcela, com **Comparar esta parcela** (ver
  [As minhas parcelas](./parcelas.md#passo-2-abra-a-parcela)).
- A partir de [Estatísticas](./estadisticas.md), clicando numa província ou localidade dos rankings.

## Passo 1: defina a referência

Cada conjunto é definido ativando filtros no seu painel.

<p align="center">
    <img src="/img/acv-compare/comparador_filtros.png" alt="Comparador com um filtro ativado no painel de Referência" width="800"/>
</p>

1. **(1)** Ative o interruptor do filtro que quer usar e escolha o seu valor. No exemplo, **Tipo de cultura:
   Tomate**.
2. **(2)** Clique em **Aplicar filtros**. O resultado aparece ao centro.

Estes são os filtros disponíveis:

| Filtro | O que inclui |
|---|---|
| **País**, **Província**, **Localidade** | As parcelas dessa zona. |
| **Parcelas** | As parcelas que escolher de entre as suas. Precisa de sessão iniciada. |
| **Localização** | As parcelas dentro de um raio (em metros) à volta do ponto que marcar no mapa. |
| **Tipo de cultura** | Apenas essa cultura. |
| **Data da campanha** | As campanhas entre os anos **Desde** e **Até** (a partir de 2020). |
| **Apenas parcelas de referência** | Apenas as parcelas que um administrador marcou como dado validado. |
| **Organização** | Apenas as campanhas partilhadas com uma organização que administra (ver [Organizações](./organizaciones.md)). Só aparece se administrar alguma. |

:::info[Como se combinam os filtros]
Os filtros de zona (os cinco que estão acima do **E**) somam-se: uma parcela entra se cumprir **qualquer um** dos que
ativar. Os filtros abaixo do **E** restringem: a cultura tem de os cumprir **todos**.
:::

:::warning[Não confunda «parcela de referência» com «conjunto de Referência»]
Uma **parcela de referência** é uma parcela validada por um administrador, e pode usá-la como filtro em qualquer um
dos dois painéis. O **conjunto de Referência** é o painel esquerdo do comparador.
:::

## Passo 2: adicione o alvo

1. **(3)** Ative o interruptor que está junto a **Alvo**.
2. Escolha os seus filtros tal como na referência.
3. Clique em **Aplicar filtros** no painel de Alvo.

Um exemplo habitual: em **Referência**, a sua cultura nas parcelas de referência; em **Alvo**, as suas próprias
parcelas com o filtro **Parcelas**.

## Passo 3: leia o resultado

<p align="center">
    <img src="/img/acv-compare/comparador_resultado.png" alt="Resultado de uma comparação com a coluna Diferença assinalada" width="800"/>
</p>

A tabela mostra, para cada categoria de impacto, o valor médio de cada conjunto **por kg de produto**.

- **(1) Diferença**: quanto o alvo se afasta da referência.
  - A **vermelho** e positivo: o alvo tem **mais** impacto. Por exemplo, +20 % significa 20 % mais do que a
    referência.
  - A **verde** e negativo: o alvo tem **menos** impacto.
  - **n/a**: não é possível calcular, porque a referência vale 0 ou o alvo não tem dados dessa categoria.
- Os separadores **Total**, **Pesticidas**, **Fertilizantes**, **Sistema de rega** e **Maneio da cultura** mostram a
  mesma comparação para uma única etapa.

A diferença é calculada assim:

```
Diferença (%) = (alvo − referência) / |referência| × 100
```

:::info[Como se calcula a média]
O valor de cada conjunto é a **média simples** das suas campanhas: todas contam o mesmo, sem ponderar por produção
nem área. Cada categoria é calculada apenas com as campanhas que a incluem, de modo que uma categoria ausente não
conta como 0.
:::

Se aparecer **«Não existem dados suficientes para os filtros selecionados»**, nenhuma cultura cumpre os filtros:
retire algum ou alargue a zona ou os anos.

## Exportar a comparação

O botão **(3) Exportar** descarrega os dados em **JSON** ou **CSV**:

- **Exportar comparação**: os dois conjuntos e os filtros aplicados.
- **Exportar referência**: apenas os valores da referência.
- **Exportar alvo**: apenas os valores do alvo.

O **JSON** conserva a estrutura completa, com metadados e detalhe por categorias. O **CSV** usa `;` como
separador e abre-se com qualquer folha de cálculo.

Se administrar uma organização, tem ainda **Exportar rastreabilidade**, que é explicado em
[Organizações](./organizaciones.md#exportar-a-rastreabilidade).

## Gerar um relatório em PDF

O botão **(2) Gerar relatório** cria um PDF com a comparação, no idioma que tiver ativo. Pode demorar um
pouco; quando está pronto, é descarregado automaticamente.

<p align="center">
    <img src="/img/acv-compare/informe_acv.png" alt="Exemplo de relatório de ACV em PDF" width="400"/>
</p>

O relatório contém:

- um resumo da comparação e recomendações para o alvo, redigidos por IA;
- os três impactos com maior diferença;
- o detalhe completo por categorias.

:::info
Se a plataforma não tiver o serviço de IA configurado, o relatório é gerado na mesma, mas sem o texto do
resumo nem as recomendações.
:::
