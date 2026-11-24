---
sidebar_label: 'Comparator'
sidebar_position: 3
---

# Comparator

The comparator answers questions such as "does my tomato crop have more impact than the average in my province?".
To do so, it sets two sets of crops against each other:

- **Reference**: the baseline you compare yourself with. It is required.
- **Target**: what you want to assess. It is optional: if you do not define it, you will only see the mean values of
  the reference.

Open it from **Compare** in the navigation bar. You can also get there with part of the work already done:

- From a plot, with **Compare this plot** (see [My plots](./parcelas.md#step-2-open-the-plot)).
- From [Statistics](./estadisticas.md), by clicking a province or town in the rankings.

## Step 1: define the reference

Each set is defined by turning on filters in its panel.

<p align="center">
    <img src="/img/acv-compare/comparador_filtros.png" alt="Comparator with one filter turned on in the Reference panel" width="800"/>
</p>

1. **(1)** Turn on the switch of the filter you want to use and choose its value. In the example, **Crop type:
   Tomato**.
2. **(2)** Click **Apply filters**. The result appears in the center.

These are the available filters:

| Filter | What it includes |
|---|---|
| **Country**, **Province**, **Town** | The plots in that area. |
| **Plots** | The plots you choose from your own. You need to be logged in. |
| **Location** | The plots within a radius (in meters) around the point you mark on the map. |
| **Crop type** | Only that crop. |
| **Season** | The campaigns between the years **From** and **To** (from 2020 onwards). |
| **Only reference plots** | Only the plots that an administrator has marked as validated data. |
| **Organization** | Only the campaigns shared with an organization you manage (see [Organizations](./organizaciones.md)). It only appears if you manage one. |

:::info[How filters are combined]
The area filters (the five above the **And**) add up: a plot is included if it meets **any** of the ones you turn
on. The filters below the **And** restrict: the crop must meet **all** of them.
:::

:::warning[Do not confuse "reference plot" with "Reference set"]
A **reference plot** is a plot validated by an administrator, and you can use it as a filter in either of the two
panels. The **Reference set** is the left panel of the comparator.
:::

## Step 2: add the target

1. **(3)** Turn on the switch next to **Target**.
2. Choose its filters just as you did for the reference.
3. Click **Apply filters** in the Target panel.

A common example: in **Reference**, your crop in the reference plots; in **Target**, your own plots with the
**Plots** filter.

## Step 3: read the result

<p align="center">
    <img src="/img/acv-compare/comparador_resultado.png" alt="Result of a comparison with the Difference column marked" width="800"/>
</p>

The table shows, for each impact category, the mean value of each set **per kg of product**.

- **(1) Difference**: how far the target is from the reference.
  - In **red** and positive: the target has **more** impact. For example, +20 % means 20 % more than the reference.
  - In **green** and negative: the target has **less** impact.
  - **n/a**: it cannot be calculated, because the reference is 0 or the target has no data for that category.
- The **Total**, **Pesticides**, **Fertilizers**, **Irrigation system** and **Crop management** tabs show the same
  comparison for a single stage.

The difference is calculated like this:

```
Difference (%) = (target − reference) / |reference| × 100
```

:::info[How the mean is calculated]
The value of each set is the **simple mean** of its campaigns: they all count the same, with no weighting by
production or area. Each category is averaged only over the campaigns that include it, so a missing category does
not count as 0.
:::

If you see **"There is not enough data for the selected filters"**, no crop meets the filters: remove one of them or
widen the area or the years.

## Exporting the comparison

The **(3) Export** button downloads the data as **JSON** or **CSV**:

- **Export comparison**: both sets and the filters applied.
- **Export reference**: only the reference values.
- **Export target**: only the target values.

The **JSON** keeps the full structure, with metadata and the breakdown by category. The **CSV** uses `;` as the
separator and opens with any spreadsheet program.

If you manage an organization, you also have **Export traceability**, which is explained in
[Organizations](./organizaciones.md#exporting-traceability).

## Generating a PDF report

The **(2) Generate report** button creates a PDF with the comparison, in the language you have active. It may take
a little while; when it is ready, it downloads by itself.

<p align="center">
    <img src="/img/acv-compare/informe_acv.png" alt="Example of an LCA report in PDF" width="400"/>
</p>

The report contains:

- a summary of the comparison and recommendations for the target, written by AI;
- the three impacts with the largest difference;
- the full breakdown by category.

:::info
If the platform does not have the AI service configured, the report is still generated, but without the summary
text or the recommendations.
:::
