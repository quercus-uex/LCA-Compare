---
sidebar_label: 'Administration'
sidebar_position: 6
---

# Administration

This page is for **platform administrators**. If your account does not have that role, you will not see this
section in the application.

When you log in as an administrator, you go straight to the panel. To return to it later, open **My account** (the
icon in the top right corner) and click **Administration**.

## How the panel is organized

<p align="center">
    <img src="/img/acv-compare/panel_admin.png" alt="Admin panel with its areas marked" width="800"/>
</p>

- **(1) Section menu**: grouped into **Data** (users, plots, crops, organizations and consents) and **Catalogs**
  (impact methods, countries, provinces and towns). The number shows how many records each one has.
- **(2) Search box**: filters the records of the open section.
- **(3) Create button**: adds a new record (in the image, **New plot**).
- **(4) Edit and delete**: the pencil opens the record's form and the trash can deletes it, after confirmation.

Related records (owner, town, plot…) are shown by name. Clicking them opens their section filtered by that record.
In forms, you choose them with a search box.

:::tip
The open section and the filters are saved in the page address: you can reload it or share the link with another
administrator.
:::

## Common tasks

### Registering a user or changing their password

1. Open **Users**.
2. Click **New user**, or the pencil of an existing user.
3. Fill in the details. The password must be at least 8 characters long; when editing, leave it empty to keep the
   current one.

Users cannot change or recover their password by themselves, so this is the way to give them a new one. Remember
that farmers' accounts are created automatically with their first LCA calculation; normally you will only have to
create other administrators by hand.

### Marking a plot as a reference plot

1. Open **Plots** and click the pencil of the plot.
2. Turn on **Reference plot** and save.

Reference plots show the "Reference" label and can be used as a filter in the comparator.

### Assigning a town to plots that do not have one

A plot without a town does not appear in the country, province or town filters of the comparator. The panel tells
you how many there are.

1. Open **Plots** and turn on **Only without town**.
2. Edit each plot and choose its town.

### Checking organizations and consents

- **Organizations**: they can be viewed and deleted. They are created and edited from the application, not from the
  panel.
- **Consents**: read only, with their organization, user, campaign and state.

## What happens when you delete

| If you delete… | This happens |
|---|---|
| A plot | Its crops and their impact results are also deleted. |
| A crop | Its impact result is also deleted. |
| An organization | Its requests and consents are deleted, and its members receive a notice. |
| A user with plots | Not allowed. Delete or reassign their plots first. |
| A user who manages organizations | Not allowed. They must transfer or delete them first. |
| A country with provinces, a province with towns or a town with plots | Not allowed. |
| An impact method with results | Not allowed. |

When a deletion is not allowed, the panel explains why. Deletions cannot be undone.

As a safety measure, an administrator cannot delete their own account or remove their own administrator role.
