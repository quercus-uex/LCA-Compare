---
sidebar_label: 'Despliegue'
sidebar_position: 2
---

# Despliegue del servicio

LCA Bridge y el [servidor IPC de openLCA](https://github.com/GreenDelta/olca-ipc-container) se despliegan aparte de
LCA-Compare, con las imágenes `ghcr.io/quercus-uex/lca-bridge` y `ghcr.io/quercus-uex/openlca-ipc`. El compose de
LCA-Compare (`deploy/compose.yaml`) no los incluye.

## Requisitos previos

- La base de datos de openLCA con los procesos necesarios ya definidos. No se incluye en la imagen por licencia.
- Acceso desde LCA Bridge al backend de LCA-Compare para enviarle los resultados (ver [Red y acceso](#red-y-acceso)).

## Datos de openLCA

El servidor IPC de openLCA utiliza la base de datos para ejecutar los cálculos de impacto ambiental. El directorio de
datos del servidor se monta en el contenedor `openlca-ipc` como `/app/data`, y el servicio se arranca con
`-db ecoinvent`, por lo que la base de datos debe estar en `<directorio de datos>/databases/ecoinvent`. A continuación
se muestra la estructura del volumen:

<p align="center">
    <img src="/img/openlca-bridge/volumen-olca-ipc.png" alt="Gráfico volumen openLCA" width="400"/>
</p>

:::note
El subdirectorio `openlca-docker/` es un proyecto Maven/Java independiente que construye la imagen del contenedor
del servidor IPC de openLCA. No tiene relación con el código Python de LCA Bridge.
:::

## Variables de entorno

El servicio lee su configuración de las siguientes variables de entorno (también de un fichero `.env` en la raíz del
repositorio):

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `OLCA_HOST` | `localhost` | Host del servidor IPC de openLCA, con o sin esquema (`localhost` o `http://openlca-ipc`) |
| `OLCA_PORT` | `8080` | Puerto del servidor IPC de openLCA |
| `LCA_COMPARE_BASE_URL` | `http://127.0.0.1:8000` | URL base del backend de LCA-Compare para enviar los resultados (en Docker, por ejemplo `http://lca-compare-backend:3000`) |
| `IMPACT_METHOD_UUID` | `20629e27-b863-4fbe-bbc2-082d3eefd1e5` | UUID del método de impacto en openLCA (EF 3.1) |
| `CALCULATION_AMOUNT` | `1` | Cantidad de producto, en kg, para la que se calculan los impactos: con `1`, los resultados son por kg |

## Red y acceso

- LCA Bridge envía los resultados a `POST /capture` del backend de LCA-Compare. El Nginx de LCA-Compare bloquea esa
  ruta desde fuera (403), así que LCA Bridge tiene que llegar al backend directamente: en Docker, conectado a la red
  del proyecto de LCA-Compare (`lca-compare_default`) y con `LCA_COMPARE_BASE_URL=http://lca-compare-backend:3000`.
- LCA-Compare no expone el cálculo: su Nginx no tiene ninguna ruta hacia LCA Bridge. Si el cálculo debe ser accesible
  desde fuera, el despliegue de LCA Bridge tiene que publicarlo con su propio proxy y protegerlo, por ejemplo con una
  clave de API en la cabecera `x-api-key`, sin exponer el servidor IPC de openLCA.

## Publicación

El workflow `.github/workflows/build.yml` del repositorio de LCA Bridge publica las imágenes `lca-bridge` y
`openlca-ipc` en cada push a `main` (o al lanzarlo manualmente), con las etiquetas `main` y `sha-<hash>`.

## Ejecución local con Docker Compose

El `docker-compose.yml` del repositorio de LCA Bridge sirve para levantar el servicio en local construyendo las imágenes.
La base de datos debe estar en `openlca-docker/data/databases/ecoinvent`:

```bash
docker compose up -d
```

LCA Bridge queda en el puerto 3000 y el servidor IPC en el 3333. Los resultados se envían a
`http://host.docker.internal:8000` (el backend de LCA-Compare en desarrollo), salvo que se defina
`LCA_COMPARE_BASE_URL`.

## Verificación

En local, desde la raíz del repositorio de LCA Bridge:

```bash
# Documentación Swagger
curl http://localhost:3000/docs

# Endpoints de cálculo
curl -X POST http://localhost:3000/capture-acv \
  -H "Content-Type: application/json" \
  -d @examples/example_in.json

curl -X POST http://localhost:3000/capture-acv-coeficientes \
  -H "Content-Type: application/json" \
  -d @examples/example_in.json
```
