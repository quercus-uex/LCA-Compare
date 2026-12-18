---
sidebar_label: 'Deployment'
sidebar_position: 2
---

# Service Deployment

LCA Bridge and the [openLCA IPC server](https://github.com/GreenDelta/olca-ipc-container) are deployed separately from LCA-Compare, with the `ghcr.io/quercus-uex/lca-bridge` and `ghcr.io/quercus-uex/openlca-ipc` images. The LCA-Compare compose file (`deploy/compose.yaml`) does not include them.

## Prerequisites

- The openLCA database with the required processes already defined. It is not included in the image for licensing reasons.
- Access from LCA Bridge to the LCA-Compare backend to send it the results (see [Network and Access](#network-and-access)).

## openLCA Data

The openLCA IPC server uses the database to run environmental impact calculations. The data directory on the server is mounted into the `openlca-ipc` container as `/app/data`, and the service is started with `-db ecoinvent`, so the database must be at `<data directory>/databases/ecoinvent`. The volume structure is shown below:

<p align="center">
    <img src="/img/openlca-bridge/volumen-olca-ipc.png" alt="openLCA volume diagram" width="400"/>
</p>

:::note
The `openlca-docker/` subdirectory is an independent Maven/Java project that builds the openLCA IPC server container image. It is unrelated to the Python code of LCA Bridge.
:::

## Environment Variables

The service reads its configuration from the following environment variables (also from a `.env` file at the repository root):

| Variable | Default value | Description |
|---|---|---|
| `OLCA_HOST` | `localhost` | openLCA IPC server host, with or without scheme (`localhost` or `http://openlca-ipc`) |
| `OLCA_PORT` | `8080` | openLCA IPC server port |
| `LCA_COMPARE_BASE_URL` | `http://127.0.0.1:8000` | Base URL of the LCA-Compare backend for sending results (in Docker, for example `http://lca-compare-backend:3000`) |
| `IMPACT_METHOD_UUID` | `20629e27-b863-4fbe-bbc2-082d3eefd1e5` | UUID of the impact method in openLCA (EF 3.1) |
| `CALCULATION_AMOUNT` | `1` | Amount of product, in kg, for which impacts are calculated: with `1`, results are per kg |

## Network and Access

- LCA Bridge sends the results to `POST /capture` on the LCA-Compare backend. The LCA-Compare Nginx blocks that route from outside (403), so LCA Bridge must reach the backend directly: in Docker, attached to the LCA-Compare project network (`lca-compare_default`) and with `LCA_COMPARE_BASE_URL=http://lca-compare-backend:3000`.
- LCA-Compare does not expose the calculation: its Nginx has no route to LCA Bridge. If the calculation must be reachable from outside, the LCA Bridge deployment has to publish it with its own proxy and protect it, for example with an API key in the `x-api-key` header, without exposing the openLCA IPC server.

## Publishing

The `.github/workflows/build.yml` workflow in the LCA Bridge repository publishes the `lca-bridge` and `openlca-ipc` images on every push to `main` (or when triggered manually), tagged `main` and `sha-<hash>`.

## Running Locally with Docker Compose

The `docker-compose.yml` file in the LCA Bridge repository starts the service locally by building the images. The database must be at `openlca-docker/data/databases/ecoinvent`:

```bash
docker compose up -d
```

LCA Bridge listens on port 3000 and the IPC server on 3333. Results are sent to `http://host.docker.internal:8000` (the LCA-Compare backend in development) unless `LCA_COMPARE_BASE_URL` is set.

## Verification

Locally, from the root of the LCA Bridge repository:

```bash
# Swagger documentation
curl http://localhost:3000/docs

# Calculation endpoints
curl -X POST http://localhost:3000/capture-acv \
  -H "Content-Type: application/json" \
  -d @examples/example_in.json

curl -X POST http://localhost:3000/capture-acv-coeficientes \
  -H "Content-Type: application/json" \
  -d @examples/example_in.json
```
