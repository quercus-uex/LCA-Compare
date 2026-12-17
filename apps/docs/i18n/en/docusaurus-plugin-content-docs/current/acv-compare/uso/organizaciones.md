---
sidebar_label: 'Organizations'
sidebar_position: 5
---

# Organizations

An organization (a cooperative, an irrigation community, a research group…) lets you analyze the campaigns of
several users together. It always works with your consent: nobody sees your data unless you accept.

There are two roles, and you can have both at once in different organizations:

- **Member**: you share some of your campaigns with an organization. Go to
  [If you are asked for access to your campaigns](#if-you-are-asked-for-access-to-your-campaigns).
- **Administrator**: you create the organization and ask other users for access. Go to
  [If you want to create an organization](#if-you-want-to-create-an-organization).

## If you are asked for access to your campaigns

### Step 1: open the request

When the administrator of an organization asks you for access, a number appears on the bell in the navigation bar.
If email sending is configured, you also receive an email.

<p align="center">
    <img src="/img/acv-compare/notificaciones.png" alt="Notifications panel with an access request" width="800"/>
</p>

1. **(1)** Click the bell to open the notifications.
2. Check which organization is asking, who manages it and which campaigns (years) it requests.

### Step 2: accept or reject

- **(2)** Decide campaign by campaign with **Accept** or **Reject**.
- **(3)** Or answer all of them at once with **Accept all** or **Reject all**.

Consent is per campaign: you can share 2025 and not 2024.

:::warning[Before you accept]
Once you have accepted a campaign, **you cannot withdraw it or leave the organization by yourself**. Only the
administrator of the organization can revoke it. If you reject a campaign, the administrator can ask you for it
again.
:::

When you accept, the administrator of the organization will be able to see your plots, crops and LCA results for
those campaigns, and use them in the comparator and in the statistics.

### Step 3: check what you have shared

In **Organizations**, the **I am a member** section (**(3)** in the next image) shows each organization, who
manages it and the state of each campaign:

| State | Meaning |
|---|---|
| **Accepted** | The organization can see that campaign. |
| **Pending** | You have not answered yet. Do it from the notifications. |
| **Rejected** | You said no. The organization does not see that campaign. |
| **Revoked** | The administrator withdrew their access to a campaign you had accepted. |

In **Notices**, inside the notifications, you will find out if an organization revokes a campaign, removes you, is
deleted or transfers its administration to you.

## If you want to create an organization

Any logged-in user can create organizations. Whoever creates one is its only administrator.

### Step 1: create the organization

<p align="center">
    <img src="/img/acv-compare/organizaciones.png" alt="Organizations page with the ones you manage and the ones you are a member of" width="800"/>
</p>

1. Click **Organizations** in the navigation bar.
2. **(1)** Click **Create organization** and type a name. The description is optional, but it helps users know who
   is asking them for access and why.
3. **(2)** Click the organization card to open its panel.

### Step 2: ask for access to campaigns

<p align="center">
    <img src="/img/acv-compare/organizacion_solicitar.png" alt="Form to request access to campaigns" width="800"/>
</p>

In the panel, open the **Request access** tab:

1. **(1)** Type the user's email. They must already be registered in LCA-Compare.
2. **(2)** Tick the campaigns you need (from 2020 to the year after the current one).
3. **(3)** Click **Send request**.

The user will receive the request in their notifications. You will receive a notice when they accept or reject.

### Step 3: manage the members

<p align="center">
    <img src="/img/acv-compare/organizacion_miembros.png" alt="Members tab of an organization's panel" width="800"/>
</p>

- **(1) Tabs**: **Members**, **Request access** and **Settings**.
- **(2) My campaigns**: tick the campaigns of your own plots that you want to contribute. No request is needed and
  they count the same as those of any member. Untick them to withdraw them.
- **(3) Member's campaigns**: each year with its state (accepted, pending, rejected or revoked). Click the **×** of
  a campaign to cancel a pending request or revoke an accepted campaign.
- **(4) View plots**: opens the member's plots, with their map, crops and results, but only for the accepted
  campaigns. The button appears when the member has at least one accepted campaign.
- **(5) Remove**: revokes all the member's campaigns and cancels their pending requests.

The affected user receives a notice of each revocation or removal.

### Step 4: analyze the organization's data

With at least one accepted campaign, the organization appears as a filter:

- In [Statistics](./estadisticas.md), in the **Organization** dropdown.
- In the [Comparator](./comparador.md), with the **Organization** filter of either of the two panels.

<p align="center">
    <img src="/img/acv-compare/comparador_organizacion.png" alt="Comparator filtered by organization, with the Export traceability button" width="800"/>
</p>

1. **(1)** Turn on **Organization** and choose yours. You can combine it with the other filters.
2. Click **Apply filters**.

The filter includes only the campaigns accepted by the members and the ones you contribute yourself. If you see
"Not enough data", check that the members have accepted campaigns that match the other filters.

### Exporting traceability

When either of the sets is filtered by an organization you manage, the **(2) Export traceability** button appears.
As well as the means, it downloads **each individual result** that went into the comparison, so that you can
justify where each figure comes from.

- You can choose **Full comparison**, **Reference only** or **Target only**.
- It only includes campaigns of organizations you manage. To export the full comparison, both sets must be filtered
  by one of them.

The file includes the filters applied with their names, the mean of each set, the aggregated comparison and one row
for each individual result: impact method, crop (type, campaign, area, production, water consumption and cycle),
plot, owner (name and email) and location. It keeps the impact data just as it arrived from openLCA, without
averaging. It does not include the geometry of the plot or other personal data.

| Format | Content |
|---|---|
| **JSON** | Full structure with `reference`, `target` and `comparison` where applicable, plus the individual data (`schemaVersion: 2`: each result carries its stages in `impacto` and the version of its data in `versionDatos`). |
| **CSV** | One row per result and impact category, with one column per stage (fertilizers, crop management, pesticides, irrigation system and, after them, the stages of results from LCA-Capture) and one with the total; a stage a result does not have is left empty. It uses `;` as the separator. |

:::info[The export is calculated when you download it]
It normally matches the comparison you see on screen, but it is calculated again with the data and the consents in
force at that moment. If you later revoke a campaign or remove a member, their campaigns no longer appear in later
exports; the file you already downloaded does not change.
:::

### Organization settings

In the **Settings** tab you can:

- **Change the name and the description**. Members see them in their requests.
- **Transfer administration** to a member who has at least one accepted campaign. You stop managing it immediately
  and it cannot be undone; you remain as a member with the campaigns you were contributing.
- **Delete the organization**. Its requests and consents are deleted, and the members are notified. It cannot be
  undone.
