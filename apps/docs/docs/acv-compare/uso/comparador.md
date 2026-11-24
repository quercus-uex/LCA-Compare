---
sidebar_label: 'Comparador'
sidebar_position: 3
---

# Comparador

El comparador responde a preguntas como «¿mi tomate tiene más impacto que la media de mi provincia?». Para ello
enfrenta dos conjuntos de cultivos:

- **Referencia**: la línea base con la que te comparas. Es obligatoria.
- **Objetivo**: lo que quieres evaluar. Es opcional: si no lo defines, verás solo los valores medios de la referencia.

Ábrelo desde **Comparador** en la barra de navegación. También puedes llegar con parte del trabajo hecho:

- Desde una parcela, con **Comparar esta parcela** (ver [Mis parcelas](./parcelas.md#paso-2-abre-la-parcela)).
- Desde [Estadísticas](./estadisticas.md), pulsando una provincia o población de los rankings.

## Paso 1: define la referencia

Cada conjunto se define activando filtros en su panel.

<p align="center">
    <img src="/img/acv-compare/comparador_filtros.png" alt="Comparador con un filtro activado en el panel de Referencia" width="800"/>
</p>

1. **(1)** Activa el interruptor del filtro que quieras usar y elige su valor. En el ejemplo, **Tipo de cultivo:
   Tomate**.
2. **(2)** Pulsa **Aplicar filtros**. El resultado aparece en el centro.

Estos son los filtros disponibles:

| Filtro | Qué incluye |
|---|---|
| **País**, **Provincia**, **Población** | Las parcelas de esa zona. |
| **Parcelas** | Las parcelas que elijas de entre las tuyas. Necesita sesión iniciada. |
| **Ubicación** | Las parcelas dentro de un radio (en metros) alrededor del punto que marques en el mapa. |
| **Tipo de cultivo** | Solo ese cultivo. |
| **Fecha de campaña** | Las campañas entre los años **Desde** y **Hasta** (a partir de 2020). |
| **Solo parcelas de referencia** | Solo las parcelas que un administrador ha marcado como dato validado. |
| **Organización** | Solo las campañas compartidas con una organización que administras (ver [Organizaciones](./organizaciones.md)). Solo aparece si administras alguna. |

:::info[Cómo se combinan los filtros]
Los filtros de zona (los cinco que están por encima de la **Y**) se suman: entra una parcela si cumple **cualquiera**
de los que actives. Los filtros de debajo de la **Y** restringen: el cultivo debe cumplirlos **todos**.
:::

:::warning[No confundas «parcela de referencia» con «conjunto de Referencia»]
Una **parcela de referencia** es una parcela validada por un administrador, y puedes usarla como filtro en cualquiera
de los dos paneles. El **conjunto de Referencia** es el panel izquierdo del comparador.
:::

## Paso 2: añade el objetivo

1. **(3)** Activa el interruptor que hay junto a **Objetivo**.
2. Elige sus filtros igual que en la referencia.
3. Pulsa **Aplicar filtros** en el panel de Objetivo.

Un ejemplo habitual: en **Referencia**, tu cultivo en las parcelas de referencia; en **Objetivo**, tus propias
parcelas con el filtro **Parcelas**.

## Paso 3: lee el resultado

<p align="center">
    <img src="/img/acv-compare/comparador_resultado.png" alt="Resultado de una comparativa con la columna Diferencia señalada" width="800"/>
</p>

La tabla muestra, para cada categoría de impacto, el valor medio de cada conjunto **por kg de producto**.

- **(1) Diferencia**: cuánto se aleja el objetivo de la referencia.
  - En **rojo** y positivo: el objetivo tiene **más** impacto. Por ejemplo, +20 % significa un 20 % más que la
    referencia.
  - En **verde** y negativo: el objetivo tiene **menos** impacto.
  - **n/a**: no se puede calcular, porque la referencia vale 0 o el objetivo no tiene datos de esa categoría.
- Las pestañas **Total**, **Pesticidas**, **Fertilizantes**, **Sistema de riego** y **Manejo de cultivo** muestran la
  misma comparativa para una sola etapa.

La diferencia se calcula así:

```
Diferencia (%) = (objetivo − referencia) / |referencia| × 100
```

:::info[Cómo se calcula la media]
El valor de cada conjunto es la **media simple** de sus campañas: todas cuentan igual, sin ponderar por producción ni
superficie. Cada categoría se promedia solo con las campañas que la incluyen, de modo que una categoría ausente no
cuenta como 0.
:::

Si aparece **«No existen datos suficientes con los filtros seleccionados»**, ningún cultivo cumple los filtros: quita
alguno o amplía la zona o los años.

## Exportar la comparativa

El botón **(3) Exportar** descarga los datos en **JSON** o **CSV**:

- **Exportar comparativa**: los dos conjuntos y los filtros aplicados.
- **Exportar referencia**: solo los valores de la referencia.
- **Exportar objetivo**: solo los valores del objetivo.

El **JSON** conserva la estructura completa, con metadatos y desglose por categorías. El **CSV** usa `;` como
separador y se abre con cualquier hoja de cálculo.

Si administras una organización, tienes además **Exportar trazabilidad**, que se explica en
[Organizaciones](./organizaciones.md#exportar-la-trazabilidad).

## Generar un informe en PDF

El botón **(2) Generar informe** crea un PDF con la comparativa, en el idioma que tengas activo. Puede tardar un
poco; cuando está listo, se descarga solo.

<p align="center">
    <img src="/img/acv-compare/informe_acv.png" alt="Ejemplo de informe de ACV en PDF" width="400"/>
</p>

El informe contiene:

- un resumen de la comparativa y recomendaciones para el objetivo, redactados por IA;
- los tres impactos con mayor diferencia;
- el desglose completo por categorías.

:::info
Si la plataforma no tiene configurado el servicio de IA, el informe se genera igualmente, pero sin el texto del
resumen ni las recomendaciones.
:::
