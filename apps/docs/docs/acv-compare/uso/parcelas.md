---
sidebar_label: 'Mis parcelas y resultados'
sidebar_position: 2
---

# Mis parcelas y resultados

En **Mis parcelas** tienes todas tus parcelas, las campañas de cada una y el resultado de ACV de cada campaña.

:::info[¿No ves ninguna parcela?]
Las parcelas aparecen cuando se registra el primer cálculo de ACV de cada una. Si echas en falta alguna o ves un
dato incorrecto, avisa al administrador: desde aquí no se pueden crear ni editar.
:::

## Paso 1: encuentra una parcela

Pulsa **Mis parcelas** en la barra de navegación.

<p align="center">
    <img src="/img/acv-compare/mis_parcelas.png" alt="Listado de parcelas con el buscador, los filtros y las vistas señalados" width="800"/>
</p>

- **(1) Buscador**: escribe el nombre, el municipio o un identificador (SIGPAC, referencia catastral o ID predial).
- **(2) Filtros**: muestra solo un cultivo, un municipio o las parcelas de referencia.
- **(3) Vista**: elige entre **Tarjetas**, **Tabla** o **Mapa**. En el mapa, cada parcela tiene el color de su cultivo
  actual.
- **(4) Ordenar por**: nombre, última campaña o superficie.
- **(5) Tarjeta de la parcela**: muestra el municipio, el cultivo actual, la superficie y el número de campañas.
  Púlsala para abrir la parcela.

:::tip
La búsqueda, los filtros y la vista se guardan en la dirección de la página: al volver desde una parcela, el listado
sigue como lo dejaste.
:::

La etiqueta **Referencia** junto al nombre indica que un administrador ha marcado esa parcela como
[parcela de referencia](./ayuda.md#glosario), es decir, como dato validado.

## Paso 2: abre la parcela

La ficha de la parcela reúne su mapa, los datos del cultivo actual y todas sus campañas.

<p align="center">
    <img src="/img/acv-compare/parcela_ejemplo.png" alt="Ficha de una parcela con sus acciones señaladas" width="800"/>
</p>

- **(1) Comparar esta parcela**: abre el [comparador](./comparador.md) con la parcela ya elegida. Tú decides si entra
  como conjunto objetivo o de referencia.
- **(2) Ver impactos**: abre el resultado de ACV del cultivo actual.
- **(3) Indicador de la gráfica**: cambia lo que muestra **Evolución por campaña**: producción, rendimiento, consumo de
  agua o el impacto total de cualquier categoría. La gráfica solo aparece si la parcela tiene más de una campaña.
- **(4) Ver impactos de cada campaña**: en **Historial de campañas**, abre el resultado de una campaña anterior.

En el mapa puedes alternar entre la capa de calles y la de satélite con el botón de la esquina superior derecha.

:::info[Mensajes que puedes encontrar]
- **Sin resultado de impacto**: esa campaña todavía no tiene un cálculo de ACV registrado.
- **Ubicación no disponible**: no se pudo situar la parcela al recibirla. Verás sus datos igualmente, pero no aparece
  en la vista de mapa ni en el filtro **Ubicación** del comparador.
:::

## Paso 3: lee el resultado de ACV

Al pulsar **Ver impactos** se abre el resultado de esa campaña.

<p align="center">
    <img src="/img/acv-compare/acv_parcela.png" alt="Resultado de ACV de una campaña" width="800"/>
</p>

Cada fila es una [categoría de impacto](./ayuda.md#categorías-de-impacto) (cambio climático, uso del agua…).

- Las columnas **Pesticidas**, **Fertilizantes**, **Sistema de riego** y **Manejo de cultivo** indican cuánto aporta
  cada etapa.
- **(2) Total**: el impacto de la campaña en esa categoría, en la unidad de la columna **Unidad**.
- **(3) Reparto por etapa**: la misma información como barra de colores, para ver de un vistazo qué etapa pesa más.
  En el ejemplo, casi toda la ecotoxicidad viene de los pesticidas (morado).
- **(1) Exportar**: descarga el resultado en **JSON** (estructura completa, con metadatos) o **CSV** (separado por
  `;`, listo para una hoja de cálculo).

:::tip[Cómo leer números como 5,24E-4]
Los valores muy pequeños se escriben en notación científica: `5,24E-4` significa 0,000524 y `3,93E-9`,
0,00000000393. Cuanto mayor es el número tras la `E-`, más pequeño es el valor.
:::

En pantallas estrechas la tabla muestra solo el total y la barra de reparto; el detalle por etapa está siempre en la
exportación.

### Resultados enviados desde LCA-Capture

Los resultados que llegan desde LCA-Capture traen las **etapas del modelo ACV de su cultivo** (por ejemplo,
«Fertilización» o «Riego») en lugar de las cuatro de siempre; se muestran con el nombre con el que llegan. Si Capture
no conocía el consumo de agua, aparece como «—».

LCA-Capture enlaza cada envío con `/envios/<identificador>`. El enlace pide iniciar sesión si hace falta y abre el
resultado de esa parcela y campaña. Cada parcela y campaña tiene un solo resultado: si después llega otro envío de la
misma campaña, sustituye al anterior, y el enlace antiguo abre el nuevo con un aviso.

## Siguiente paso

Para saber si esos valores son altos o bajos, [compara la parcela](./comparador.md) con otras del mismo cultivo.
