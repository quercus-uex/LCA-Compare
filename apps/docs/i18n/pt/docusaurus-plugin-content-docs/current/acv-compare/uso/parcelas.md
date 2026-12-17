---
sidebar_label: 'As minhas parcelas e resultados'
sidebar_position: 2
---

# As minhas parcelas e resultados

Em **As minhas parcelas** tem todas as suas parcelas, as campanhas de cada uma e o resultado de ACV de cada campanha.

:::info[Não vê nenhuma parcela?]
As parcelas aparecem quando é registado o primeiro cálculo de ACV de cada uma. Se der pela falta de alguma ou vir um
dado incorreto, avise o administrador: a partir daqui não é possível criá-las nem editá-las.
:::

## Passo 1: encontre uma parcela

Clique em **As minhas parcelas** na barra de navegação.

<p align="center">
    <img src="/img/acv-compare/mis_parcelas.png" alt="Lista de parcelas com a pesquisa, os filtros e as vistas assinalados" width="800"/>
</p>

- **(1) Pesquisa**: escreva o nome, a localidade ou um identificador (SIGPAC, referência cadastral ou ID predial).
- **(2) Filtros**: mostre apenas uma cultura, uma localidade ou as parcelas de referência.
- **(3) Vista**: escolha entre **Cartões**, **Tabela** ou **Mapa**. No mapa, cada parcela tem a cor da sua cultura
  atual.
- **(4) Ordenar por**: nome, última campanha ou área.
- **(5) Cartão da parcela**: mostra a localidade, a cultura atual, a área e o número de campanhas.
  Clique nele para abrir a parcela.

:::tip
A pesquisa, os filtros e a vista ficam guardados no endereço da página: ao voltar de uma parcela, a lista continua
como a deixou.
:::

A etiqueta **Referência** junto ao nome indica que um administrador marcou essa parcela como
[parcela de referência](./ayuda.md#glossário), ou seja, como dado validado.

## Passo 2: abra a parcela

A ficha da parcela reúne o seu mapa, os dados da cultura atual e todas as suas campanhas.

<p align="center">
    <img src="/img/acv-compare/parcela_ejemplo.png" alt="Ficha de uma parcela com as suas ações assinaladas" width="800"/>
</p>

- **(1) Comparar esta parcela**: abre o [comparador](./comparador.md) com a parcela já escolhida. É você que decide
  se entra como conjunto alvo ou de referência.
- **(2) Ver impactos**: abre o resultado de ACV da cultura atual.
- **(3) Indicador do gráfico**: muda o que é mostrado em **Evolução por campanha**: produção, rendimento, consumo de
  água ou o impacto total de qualquer categoria. O gráfico só aparece se a parcela tiver mais de uma campanha.
- **(4) Ver impactos de cada campanha**: em **Histórico de campanhas**, abre o resultado de uma campanha anterior.

No mapa pode alternar entre a camada de ruas e a de satélite com o botão do canto superior direito.

:::info[Mensagens que pode encontrar]
- **Sem resultado de impacto**: essa campanha ainda não tem um cálculo de ACV registado.
- **Localização não disponível**: não foi possível situar a parcela ao recebê-la. Verá os seus dados na mesma, mas
  não aparece na vista de mapa nem no filtro **Localização** do comparador.
:::

## Passo 3: leia o resultado de ACV

Ao clicar em **Ver impactos** abre-se o resultado dessa campanha.

<p align="center">
    <img src="/img/acv-compare/acv_parcela.png" alt="Resultado de ACV de uma campanha" width="800"/>
</p>

Cada linha é uma [categoria de impacto](./ayuda.md#categorias-de-impacto) (alterações climáticas, uso da água…).

- As colunas **Pesticidas**, **Fertilizantes**, **Sistema de rega** e **Maneio da cultura** indicam quanto contribui
  cada etapa.
- **(2) Total**: o impacto da campanha nessa categoria, na unidade da coluna **Unidade**.
- **(3) Repartição por etapa**: a mesma informação como barra de cores, para ver de relance que etapa pesa mais.
  No exemplo, quase toda a ecotoxicidade vem dos pesticidas (roxo).
- **(1) Exportar**: descarrega o resultado em **JSON** (estrutura completa, com metadados) ou **CSV** (separado por
  `;`, pronto para uma folha de cálculo).

:::tip[Como ler números como 5,24E-4]
Os valores muito pequenos são escritos em notação científica: `5,24E-4` significa 0,000524 e `3,93E-9`,
0,00000000393. Quanto maior for o número depois de `E-`, mais pequeno é o valor.
:::

Em ecrãs estreitos a tabela mostra apenas o total e a barra de repartição; o detalhe por etapa está sempre na
exportação.

### Resultados enviados a partir do LCA-Capture

Os resultados que chegam do LCA-Capture trazem as **etapas do modelo ACV da sua cultura** (por exemplo,
«Fertilización» ou «Riego») em vez das quatro habituais; são mostradas com o nome com que chegam. Se o Capture não
conhecia o consumo de água, aparece como «—».

O LCA-Capture liga cada envio a `/envios/<identificador>`. A ligação pede para iniciar sessão se for preciso e abre o
resultado dessa parcela e campanha. Cada parcela e campanha tem um só resultado: se depois chegar outro envio da mesma
campanha, substitui o anterior, e a ligação antiga abre o novo com um aviso.

## Passo seguinte

Para saber se esses valores são altos ou baixos, [compare a parcela](./comparador.md) com outras da mesma cultura.
