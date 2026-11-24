---
sidebar_label: 'Administración'
sidebar_position: 6
---

# Administración

Esta página es para los **administradores de la plataforma**. Si tu cuenta no tiene ese rol, no verás esta sección
en la aplicación.

Al iniciar sesión como administrador entras directamente en el panel. Para volver a él más tarde, abre **Mi cuenta**
(el icono de la esquina superior derecha) y pulsa **Administración**.

## Cómo se organiza el panel

<p align="center">
    <img src="/img/acv-compare/panel_admin.png" alt="Panel de administración con sus zonas señaladas" width="800"/>
</p>

- **(1) Menú de secciones**: agrupadas en **Datos** (usuarios, parcelas, cultivos, organizaciones y consentimientos)
  y **Catálogos** (métodos de impacto, países, provincias y poblaciones). El número indica cuántos registros tiene
  cada una.
- **(2) Buscador**: filtra los registros de la sección abierta.
- **(3) Botón de crear**: añade un registro nuevo (en la imagen, **Nueva parcela**).
- **(4) Editar y eliminar**: el lápiz abre el formulario del registro y la papelera lo elimina, previa confirmación.

Los registros relacionados (propietario, población, parcela…) se muestran por su nombre. Al pulsarlos se abre su
sección filtrada por ese registro. En los formularios se eligen con un buscador.

:::tip
La sección abierta y los filtros se guardan en la dirección de la página: puedes recargarla o compartir el enlace con
otro administrador.
:::

## Tareas habituales

### Dar de alta un usuario o cambiar su contraseña

1. Abre **Usuarios**.
2. Pulsa **Nuevo usuario**, o el lápiz de un usuario existente.
3. Rellena los datos. La contraseña debe tener al menos 8 caracteres; al editar, déjala vacía para mantener la actual.

Los usuarios no pueden cambiar ni recuperar su contraseña por su cuenta, así que esta es la forma de darles una nueva.
Recuerda que las cuentas de los agricultores se crean solas con su primer cálculo de ACV; normalmente solo tendrás que
crear a mano otros administradores.

### Marcar una parcela como parcela de referencia

1. Abre **Parcelas** y pulsa el lápiz de la parcela.
2. Activa **Parcela de referencia** y guarda.

Las parcelas de referencia muestran la etiqueta «Referencia» y se pueden usar como filtro en el comparador.

### Asignar población a las parcelas que no la tienen

Una parcela sin población no aparece en los filtros por país, provincia o población del comparador. El panel avisa de
cuántas hay.

1. Abre **Parcelas** y activa **Solo sin población**.
2. Edita cada parcela y elige su población.

### Consultar organizaciones y consentimientos

- **Organizaciones**: se pueden consultar y eliminar. Se crean y editan desde la aplicación, no desde el panel.
- **Consentimientos**: solo de consulta, con su organización, usuario, campaña y estado.

## Qué ocurre al eliminar

| Si eliminas… | Ocurre esto |
|---|---|
| Una parcela | Se eliminan también sus cultivos y sus resultados de impacto. |
| Un cultivo | Se elimina también su resultado de impacto. |
| Una organización | Se eliminan sus solicitudes y consentimientos, y sus miembros reciben un aviso. |
| Un usuario con parcelas | No se permite. Elimina o reasigna antes sus parcelas. |
| Un usuario que administra organizaciones | No se permite. Antes debe transferirlas o eliminarlas. |
| Un país con provincias, una provincia con poblaciones o una población con parcelas | No se permite. |
| Un método de impacto con resultados | No se permite. |

Cuando una eliminación no se permite, el panel explica el motivo. Las eliminaciones no se pueden deshacer.

Como medida de seguridad, un administrador no puede eliminar su propia cuenta ni quitarse el rol de administrador.
