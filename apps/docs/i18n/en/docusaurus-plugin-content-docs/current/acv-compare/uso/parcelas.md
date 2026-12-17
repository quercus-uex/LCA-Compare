---
sidebar_label: 'My plots and results'
sidebar_position: 2
---

# My plots and results

In **My plots** you have all your plots, the campaigns of each one and the LCA result of each campaign.

:::info[Can't see any plots?]
Plots appear when the first LCA calculation for each one is recorded. If one is missing or you see incorrect data,
tell the administrator: plots cannot be created or edited from here.
:::

## Step 1: find a plot

Click **My plots** in the navigation bar.

<p align="center">
    <img src="/img/acv-compare/mis_parcelas.png" alt="List of plots with the search box, the filters and the views marked" width="800"/>
</p>

- **(1) Search box**: type the name, the town or an identifier (SIGPAC, cadastral reference or land registry ID).
- **(2) Filters**: show only one crop, one town or the reference plots.
- **(3) View**: choose between **Cards**, **Table** or **Map**. On the map, each plot has the color of its current
  crop.
- **(4) Sort by**: name, latest campaign or area.
- **(5) Plot card**: shows the town, the current crop, the area and the number of campaigns. Click it to open the
  plot.

:::tip
The search, the filters and the view are saved in the page address: when you come back from a plot, the list is
just as you left it.
:::

The **Reference** label next to the name means that an administrator has marked that plot as a
[reference plot](./ayuda.md#glossary), that is, as validated data.

## Step 2: open the plot

The plot page brings together its map, the data of the current crop and all its campaigns.

<p align="center">
    <img src="/img/acv-compare/parcela_ejemplo.png" alt="Page of a plot with its actions marked" width="800"/>
</p>

- **(1) Compare this plot**: opens the [comparator](./comparador.md) with the plot already selected. You decide
  whether it goes in as the target set or the reference set.
- **(2) View impacts**: opens the LCA result of the current crop.
- **(3) Chart indicator**: changes what **Evolution by campaign** shows: production, yield, water consumption or the
  total impact of any category. The chart only appears if the plot has more than one campaign.
- **(4) View impacts of each campaign**: in **Campaign history**, opens the result of an earlier campaign.

On the map you can switch between the street layer and the satellite layer with the button in the top right corner.

:::info[Messages you may see]
- **No impact result**: that campaign does not have an LCA calculation recorded yet.
- **Location not available**: the plot could not be located when it was received. You will still see its data, but
  it does not appear in the map view or in the **Location** filter of the comparator.
:::

## Step 3: read the LCA result

When you click **View impacts**, the result of that campaign opens.

<p align="center">
    <img src="/img/acv-compare/acv_parcela.png" alt="LCA result of a campaign" width="800"/>
</p>

Each row is an [impact category](./ayuda.md#impact-categories) (climate change, water use…).

- The **Pesticides**, **Fertilizers**, **Irrigation system** and **Crop management** columns show how much each
  stage contributes.
- **(2) Total**: the impact of the campaign in that category, in the unit shown in the **Unit** column.
- **(3) Share by stage**: the same information as a colored bar, so you can see at a glance which stage weighs most.
  In the example, almost all the ecotoxicity comes from pesticides (purple).
- **(1) Export**: downloads the result as **JSON** (full structure, with metadata) or **CSV** (separated by `;`,
  ready for a spreadsheet).

:::tip[How to read numbers like 5,24E-4]
Very small values are written in scientific notation: `5,24E-4` means 0.000524 and `3,93E-9` means 0.00000000393.
The larger the number after the `E-`, the smaller the value.
:::

On narrow screens the table shows only the total and the share bar; the detail by stage is always in the export.

### Results sent from LCA-Capture

Results that arrive from LCA-Capture carry the **stages of their crop's LCA model** (for example, «Fertilización» or
«Riego») instead of the usual four; they are shown with the name they arrive with. If Capture did not know the water
consumption, it is shown as «—».

LCA-Capture links each submission to `/envios/<identifier>`. The link asks you to sign in if needed and opens the
result of that plot and season. Each plot and season has a single result: if another submission for the same season
arrives later, it replaces the previous one, and the old link opens the new one with a notice.

## Next step

To find out whether those values are high or low, [compare the plot](./comparador.md) with others growing the same
crop.
