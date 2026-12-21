# LCA-Compare

## Introduction
LCA-Compare is a web app for visualizing and comparing the Life Cycle Assessment (LCA) of crops.

It is one of the three services of the LCA stack: [LCA-Capture](https://github.com/quercus-uex/LCA-Capture) records
the farm data, [LCA-Bridge](https://github.com/quercus-uex/LCA-Bridge) computes the LCA with openLCA, and LCA-Compare
stores the results and compares them. It can also run on its own, fed through its ingestion API. The full
documentation is at <https://lca-stack-docs.netlify.app/en/> (see [Documentation](#documentation)).

▶️ Watch the explanatory video: [LCA-Compare on YouTube](https://youtu.be/zB5d2SOHeCM)

## Functionality
LCA-Compare provides a simple, intuitive interface to explore and compare the LCA results of crops and identify areas for improvement. The app lets you...
- Analyze the impact results of your own crop.
- Compare different groups of crops using the available filters.
- Export comparison results to **JSON** and **CSV**.
- Manage plots with **SIGPAC** and **Catastro** (Spain) and **SNIC** predial cadastre (Portugal) integration for locating and geospatially representing polygons.
- Generate automated reports.
- Use **AI** integration for assisted analysis.
- Use the interface in Spanish, English or Portuguese.

## Architecture

LCA-Compare follows a three-tier architecture (presentation, application and data) whose tiers communicate only
through a documented REST API; everything outside the blue boundary is an external service.

![LCA-Compare architecture](architecture.jpeg)

The numbered markers trace the life of a result:

1. Farm inputs are recorded in **LCA-Capture**, and an LCA engine computes the crop LCA (in the reference deployment,
   [LCA-Bridge](https://github.com/quercus-uex/LCA-Bridge) with openLCA).
2. The engine-independent JSON result is sent to an ingestion endpoint: `PUT /ingesta/capture/:exportacionId` from
   LCA-Capture, or the legacy `POST /capture` from the LCA-Bridge API v1.
3. The parcel polygon is resolved from the official cadastral registries (SIGPAC/Catastro in Spain, SNIC in Portugal).
4. The result is stored in PostgreSQL/PostGIS, linked to its parcel, campaign and impact method.
5. Users compose reference and target crop sets in the web app, and the comparison is computed on demand.
6. A comparison can be turned into a PDF report with AI-generated narrative through OpenRouter.

### Backend (`apps/server/src`)
NestJS REST API. The current public controllers cover:
- **Authentication** (`/auth`) - JWT login (there is no self-registration; administrators create users)
- **Users** (`/usuario`) - Authenticated user's profile
- **Plots** (`/parcela`) - The authenticated user's plots, with geospatial data
- **Impact results** (`/resultado`) - Querying LCA results
- **Comparator** (`/compare`) - Crop comparison, JSON/CSV export and PDF report generation
- **Statistics** (`/stats`) - KPIs and aggregations for the statistics dashboard
- **Organizations** (`/organizaciones`, `/consentimientos`, `/notificaciones`) - Organizations, per-campaign consent requests and in-app notifications
- **Administration** (`/admin`) - CRUD for users, plots, crops, impact methods and locations, plus viewing organizations and consents
- **Locations** (`/pais`, `/provincia`, `/poblacion`) - Territorial data lookup
- **Crop types** (`/cultivo/tipos`) - Crop types that have results, for the comparator filter
- **Ingest from LCA-Capture** (`/ingesta/capture`, `/envios`) - Receives the results LCA-Capture sends (API key in
  `x-api-key`, idempotent by `exportacionId`) and serves the stable link to each submission
- **Legacy ingest from LCA-Bridge v1** (`/capture`) - Receives LCA results from the LCA-Bridge API v1 and creates the
  related user, plot and crop; production and water use arrive in t/ha and m³/ha and are converted to totals with the
  plot area. It has no authentication and is only reachable inside the Docker network

The backend's OpenAPI documentation is available at `/docs` when accessing the server directly, or at `/api/docs` through the frontend proxy.

## Technologies
The technologies used to build the web app are listed below:

### Backend
- **Node.js 22**
- **NestJS 11**
- **Prisma ORM 7**
- **PostgreSQL with PostGIS**
- **JWT** for authentication
- **Swagger/OpenAPI** for documentation
- **Playwright** for report generation
- **Handlebars** for templates
- **Nodemailer** for sending emails
- **OpenRouter SDK** for AI integration
- **proj4** for coordinate transformations
- **argon2** for password hashing

### Frontend
- **React 19**
- **TypeScript 5**
- **Vite 7**
- **TailwindCSS 4**
- **DaisyUI 5**
- **Leaflet / React-Leaflet** for maps
- **React Router 7**
- **React Hook Form**
- **i18next / react-i18next** for translations (`es`, `en`, `pt`)
- **Recharts** for charts
- **Luxon** for dates
- **Sonner** for notifications

## External services
To locate plots, the public APIs of SIGPAC and Catastro (Spain) and the SNIC predial cadastre of DGT (Portugal) have been integrated. This allows storing the polygon that represents each plot for later use in the comparator.

The system also communicates with:
- **LCA-Capture** and **LCA-Bridge**, which send it the LCA results (LCA-Compare never calls them)
- **OpenRouter** for AI-assisted capabilities (optional)
- An **SMTP** server for the welcome email to new users and the organization notices (optional)

## Documentation
The documentation (Spanish, English and Portuguese) is no longer in this repository. It lives in the
[lca-stack](https://github.com/quercus-uex/lca-stack) repository and is published at
<https://lca-stack-docs.netlify.app/en/>. The LCA-Compare pages are:

- [Introduction](https://lca-stack-docs.netlify.app/en/docs/lca-compare/introduccion) - Features, roles, architecture and technology stack
- [User manual](https://lca-stack-docs.netlify.app/en/docs/lca-compare/uso) - Plots, comparator, statistics, organizations and administration
- [API overview](https://lca-stack-docs.netlify.app/en/docs/lca-compare/api/vision-general) - Authentication, errors and the full endpoint list
- [Ingest from LCA-Capture](https://lca-stack-docs.netlify.app/en/docs/lca-compare/api/ingesta-capture) and
  [ingest from LCA-Bridge v1](https://lca-stack-docs.netlify.app/en/docs/lca-compare/api/ingesta-bridge-v1) - Request and response formats
- [Data model](https://lca-stack-docs.netlify.app/en/docs/lca-compare/modelo-de-datos) - Schema, stored result shapes and migrations
- [Development environment](https://lca-stack-docs.netlify.app/en/docs/lca-compare/desarrollo) - Setup, scripts, tests and code rules
- [Service deployment](https://lca-stack-docs.netlify.app/en/docs/lca-compare/despliegue) - Deployment, CI/CD, backups and restore
- [Joint deployment](https://lca-stack-docs.netlify.app/en/docs/despliegue) - The three services of the stack together

The screenshots of the user manual are generated from this repository with `pnpm docs:screenshots`, which writes them
to `../lca-stack/docs` (`DOCS_DIR` to change it); see the development page for its requirements.

## Environment variables
Both tables are also explained in the [development](https://lca-stack-docs.netlify.app/en/docs/lca-compare/desarrollo) and
[deployment](https://lca-stack-docs.netlify.app/en/docs/lca-compare/despliegue) pages.

### Development
The local backend reads its variables from `.env` (see `.env.example`):

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection URL |
| `DB_USER` | Database user (used by `docker-compose.yaml`) |
| `DB_PASSWORD` | Database password (used by `docker-compose.yaml`) |
| `JWT_SECRET` | Secret used to sign JWT tokens |
| `OPENROUTER_API_KEY` | OpenRouter API key (optional: without it, reports omit the AI-generated text) |
| `OPENROUTER_MODEL` | OpenRouter model (optional; defaults to `openai/gpt-oss-120b:nitro`) |
| `MAILER_EMAIL` | Email account used to send notifications (optional: without `MAILER_*`, new users get no welcome email) |
| `MAILER_PASSWORD` | Email service password |
| `MAILER_HOST` / `MAILER_PORT` | SMTP server and port (default `587`); leave `MAILER_HOST` empty to use Gmail |
| `DEFAULT_IMPACT_METHOD_UUID` | UUID of the default impact method (EF 3.1) |
| `CAPTURE_INGESTA_API_KEY` | Key LCA-Capture sends in `x-api-key` to `PUT /ingesta/capture/:exportacionId` (optional: without it the ingest answers 503 `INGESTA_NO_CONFIGURADA`) |
| `PORT` | Backend port; use `8000` in development for the Vite proxy (`3000` is the Nest and container default) |

### Production
The deployment reads its variables from the `.env` next to `compose.yaml` (see `deploy/.env.example`). `DATABASE_URL` is
built from `DB_USER` and `DB_PASSWORD`.

| Variable | Description |
|----------|-------------|
| `TAG` | Image tag (`X.Y.Z` or `main`); `deploy/deploy.sh` sets it on every deploy |
| `DB_USER` / `DB_PASSWORD` | Database credentials |
| `JWT_SECRET` | Secret used to sign JWT tokens |
| `OPENROUTER_API_KEY` | OpenRouter API key (optional) |
| `OPENROUTER_MODEL` | OpenRouter model (optional; defaults to `openai/gpt-oss-120b:nitro`) |
| `MAILER_EMAIL` / `MAILER_PASSWORD` | Account used to send notifications (optional) |
| `MAILER_HOST` / `MAILER_PORT` | SMTP server and port (default `587`); leave `MAILER_HOST` empty to use Gmail |
| `DEFAULT_IMPACT_METHOD_UUID` | UUID of the default impact method (EF 3.1) |
| `CAPTURE_INGESTA_API_KEY` | Optional. Key LCA-Capture sends in `x-api-key` to `PUT /api/ingesta/capture/:exportacionId`; without it the ingest answers 503 |
| `BACKUP_SCHEDULE` | Backup cron schedule (default `0 3 * * *`) |
| `BACKUP_S3_ENABLED` / `BACKUP_LOCAL_ENABLED` | Enable backups to S3 and/or local disk (defaults `false` / `true`) |
| `BACKUP_LOCAL_DIR` | Local backup directory (default `./backups`) |
| `BACKUP_LOCAL_DAILY_DAYS` / `BACKUP_LOCAL_WEEKLY_DAYS` | Days local daily/weekly backups are kept (defaults `8` / `29`; `0` keeps them) |
| `BACKUP_S3_ENDPOINT` / `BACKUP_S3_REGION` / `BACKUP_S3_BUCKET` | Backup S3 bucket configuration |
| `BACKUP_S3_ACCESS_KEY_ID` / `BACKUP_S3_SECRET_ACCESS_KEY` | IAM credentials for uploading backups to S3 |

## Development
Requirements: Node.js 22, pnpm 12 (the exact version is pinned in `packageManager` in `package.json`) and Docker with
the Compose plugin for the database.

```bash
cp .env.example .env   # then adjust the values
pnpm install
pnpm --filter common build
pnpm server:prisma:generate

docker compose up -d db
pnpm server:prisma:migrate:deploy   # creates the schema and loads the initial data

pnpm server:dev   # API on the port set in PORT (8000 in .env.example)
pnpm web:dev      # Vite dev server; it proxies /api to http://localhost:8000
```

Schema changes are made through migrations (`pnpm server:prisma:migrate:dev`), never with `prisma db push`.

Tests and checks (only the backend has tests):

```bash
pnpm server:test   # backend unit tests (Jest)
pnpm server:lint   # ESLint on the backend, with --fix
pnpm web:lint      # ESLint on the frontend
pnpm build         # builds common, server and web
```

More detail (creating an administrator, all scripts, code rules) in the
[development page](https://lca-stack-docs.netlify.app/en/docs/lca-compare/desarrollo).

## Deployment
LCA-Compare is deployed with `deploy/compose.yaml` and the backup script `deploy/backup.sh`, using the public images
published on GHCR (`ghcr.io/quercus-uex/lca-compare-backend` and `lca-compare-frontend`). LCA-Bridge, the openLCA IPC
server and LCA-Capture are deployed separately. To deploy the three services together, use the joint deployment in the
`deploy/` folder of [lca-stack](https://github.com/quercus-uex/lca-stack), described in the
[deployment section](https://lca-stack-docs.netlify.app/en/docs/despliegue) of the documentation.

Requirements: Docker with the Compose plugin on the server, and SSH access to it from a clone of this repository.

The first time, create the deployment directory and its `.env` on the server:

```bash
mkdir ~/lca-compare && cd ~/lca-compare
# copy deploy/.env.example as .env, then fill it in
chmod 600 .env
```

Then deploy from your local clone, giving the server and a version (a `vX.Y.Z` git tag without the `v`, or `main`):

```bash
DEPLOY_HOST=<user>@<server> deploy/deploy.sh X.Y.Z
```

The script uploads `compose.yaml` and `backup.sh` from that version to `~/lca-compare` (`DEPLOY_DIR` to change it),
pulls the images (stopping without changes if they are not published yet), sets `TAG` in `.env`, runs
`docker compose up -d --remove-orphans` and prunes unused images.

The compose file (project `lca-compare`) starts these services; only port 80 is published:
- **db** - PostgreSQL with PostGIS
- **migrate** - Applies the Prisma migrations (schema and initial data) and exits; the backend does not start if it fails
- **lca-compare-backend** - NestJS API
- **lca-compare-frontend** - React frontend served by Nginx, which acts as the reverse proxy (port 80)
- **db-backup** - Automatic database backups (stock `postgres:17-alpine` image running `backup.sh`)

After the first start, create the first administrator on the server, from `~/lca-compare`:

```bash
docker compose run --rm lca-compare-backend node apps/server/dist/src/scripts/create-admin.js \
  --email="admin@example.com" --password="secret" --nombre="Admin" --apellidos="Platform"
```

### Updating
The `Build images` workflow runs lint and the backend tests, then publishes the images on every push to `main` or
`develop` (tags `main`/`develop` and `sha-<hash>`) and on every `vX.Y.Z` git tag (tags `X.Y.Z`, `X.Y` and `sha-<hash>`). Once they are
published, deploy the new version (or roll back to an older one) with the same command:

```bash
DEPLOY_HOST=<user>@<server> deploy/deploy.sh X.Y.Z
```

Database migrations already applied are not rolled back. Servers still running the old `lca-platform` project (up to
1.4.0) need a one-time migration, described in the
[deployment page](https://lca-stack-docs.netlify.app/en/docs/lca-compare/despliegue#migrating-from-the-lca-platform-project). Backups and restore are
described there too.

## Demo instance
`deploy/demo/` contains a self-contained, temporary LCA-Compare instance for showcasing the app: database, backend and
frontend only (no LCA-Bridge, openLCA or backups), populated with synthetic data. It uses the same GHCR images as
production and runs as a separate Compose project (`lca-compare-demo`), so it can live next to the production stack.

The demo shows version 1.3.0: `deploy/demo/compose.yaml` pins the images to that tag. Features added after it
(organizations, consents and notifications, the ingest from LCA-Capture) are not in the demo; the
[deployment page](https://lca-stack-docs.netlify.app/en/docs/lca-compare/despliegue#demo-instance) lists the differences.

Requirements: Docker with the Compose plugin. Copy the
`deploy/demo/` folder to the machine (or use it from a clone of the repository) and run:

```bash
cd deploy/demo
./demo.sh up
```

The script only asks for what the demo needs, either from the environment or interactively:

| Variable | Description |
|----------|-------------|
| `DEMO_ADMIN_EMAIL` | Email of the demo administrator |
| `DEMO_PASSWORD` | Password (min. 8 characters) for the administrator and all sample users |
| `DEMO_PORT` | Optional. Host port for the web app (default `8080`) |
| `TAG` | Optional. Image tag (default `1.3.0`, set in `deploy/demo/compose.yaml`) |
| `OPENROUTER_API_KEY` | Optional. Without it, comparison reports omit the AI-generated text |
| `OPENROUTER_MODEL` | Optional. OpenRouter model for that text |

The internal secrets (`DB_PASSWORD`, `JWT_SECRET`, `CALC_API_KEY`) are generated at random into `deploy/demo/.env` on
the first run.

`./demo.sh up` starts the stack, waits for the migrations and, if the database is empty, runs the `seed-demo` script
from the backend image. It creates:
- An administrator plus 8 sample farmers (`maria.sanchez@example.com`, `joao.silva@example.com`, ...), all with
  `DEMO_PASSWORD`; the script prints the full list.
- Around 40 plots in 17 municipalities of Spain and Portugal, with 3-5 campaigns each between 2021 and 2025 (tomato,
  maize, rice, olive, vineyard, wheat, almond and cherry) and their LCA results, including one reference plot per crop
  type.

The data is deterministic and synthetic: plot polygons are generated around each municipality and do not match real
SIGPAC/Catastro parcels, and no external service is called. The seed script refuses to run against a database that
already has users. Running `./demo.sh up` again restarts the demo without re-seeding it.

To remove the demo and all its data (containers, volume and generated `.env`):

```bash
./demo.sh down
```

## Usage
By default the web app is mapped to port 80. The API is available under the `/api` path and the Swagger documentation through the proxy at `/api/docs`.

### Main endpoints
- `POST /auth/login` - Login
- `GET /usuario` - Authenticated user
- `GET /parcela` - List the user's plots
- `GET /parcela/:id` - Plot with geometry
- `GET /resultado/:id` - LCA result
- `POST /compare` - Compare crops
- `POST /compare/export` - Export the comparison to JSON or CSV
- `POST /compare/report` - Generate the comparison report
- `GET /stats/global` - Global statistics
- `GET /organizaciones` - Organizations the user manages or belongs to
- `GET /notificaciones` - Pending consent requests and notices
- `PUT /ingesta/capture/:exportacionId` - Ingest a result sent by LCA-Capture (API key in `x-api-key`)
- `GET /envios/:exportacionId` - Stable link to a submission from LCA-Capture
- `POST /capture` - Legacy ingest from the LCA-Bridge API v1 (Docker network only; Nginx answers 403 to `/api/capture`)
- `GET /api/docs` - Swagger documentation through the frontend proxy

The full list, with the access level of each endpoint, is in the [API overview](https://lca-stack-docs.netlify.app/en/docs/lca-compare/api/vision-general).

## Project structure
```
├── apps/
│   ├── server/             # NestJS backend
│   │   ├── src/
│   │   └── prisma/         # Prisma schema and migrations (including initial data)
│   └── web/                # React frontend
│       └── src/
├── packages/
│   └── common/             # DTOs, types and constants shared via subpath exports
├── deploy/                 # Production compose.yaml, backup.sh, deploy.sh and .env.example
│   └── demo/               # Temporary demo instance (compose.yaml and demo.sh)
├── examples/               # Example body for the legacy ingest (`POST /capture`)
├── utils/                  # Development tools (`pnpm screenshots`, `pnpm docs:screenshots` for lca-stack)
├── .github/workflows/      # Image build and GHCR clean-up workflows
├── pnpm-workspace.yaml     # pnpm workspace
├── turbo.json              # Turborepo pipeline
└── docker-compose.yaml     # Development database
```

## Authors

- **Iván Ruiz** - [ivanr@unex.es](mailto:ivanr@unex.es)
- **Arturo Barriga** - [arturobc@unex.es](mailto:arturobc@unex.es)
- **María Paniagua** - [maria.paniaguac@juntaex.es](mailto:maria.paniaguac@juntaex.es)
- **Carlos Campillo** - [carlos.campillo@juntaex.es](mailto:carlos.campillo@juntaex.es)
- **Pedro J. Clemente** - [pjclemente@unex.es](mailto:pjclemente@unex.es)
