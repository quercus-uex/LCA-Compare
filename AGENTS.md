# AGENTS.md

## Project Shape

- pnpm 10/Turborepo monorepo: apps live in `apps/*`, shared packages in `packages/*`.
- Backend is NestJS in `apps/server`; real entrypoints are `src/main.ts` and `src/app.module.ts`.
- Frontend is React 19/Vite in `apps/web`; routes are declared in `src/App.tsx` (route components under `src/routes/`), providers in `src/main.tsx`, API base is `API_BASE_URL = '/api'` in `src/common/constants.ts`.
- Frontend UI strings live in `apps/web/src/i18n/locales/{es,en,pt}.ts`; add new keys to all three or the UI falls back inconsistently.
- The user docs (Docusaurus, `es`/`en`/`pt`) live in the separate `quercus-uex/lca-stack` repository (`docs/`, usually cloned next to this one as `../lca-stack`), not here. Their LCA-Compare section is `docs/lca-compare/` (renamed from `acv-compare`). When a change here alters behaviour, configuration or deployment, update those docs in all three locales.
- `packages/common` is a real TypeScript package; backend/frontend import shared DTOs/constants from subpath exports such as `common/impact`, `common/compare`, and `common/api`.
- `.opencode/`, `opencode.json`, and `.agents/` are OpenCode config, not app code; load the `customize-opencode` skill before editing them.

## Commands

```bash
pnpm install
pnpm dev                  # turbo dev across apps, TUI
pnpm build                # turbo build across common/server/web
pnpm lint                 # turbo lint
```

```bash
pnpm --filter common build        # required before consumers can resolve common/dist after clean install
pnpm --filter common typecheck
pnpm server:prisma:generate       # generates apps/server/src/generated/prisma
pnpm server:dev                   # Nest watch mode
pnpm server:build                 # Nest build
pnpm server:lint                  # eslint with --fix and type-aware rules
pnpm server:test                  # Jest backend unit tests
pnpm --filter server test:cov     # backend coverage
pnpm web:dev                      # Vite --host
pnpm web:build                    # tsc -b then vite build
pnpm web:lint                     # eslint .
```

- To run one backend spec, use Jest after the filter, e.g. `pnpm --filter server test -- stats.service.spec.ts`.
- Only `apps/server` has tests; `web` has no test script.
- Clean backend verification needs `pnpm --filter common build` before server tests/build, and `pnpm server:prisma:generate` before anything that imports `src/generated/prisma`.

## Prisma And Database

- Prisma config is `apps/server/prisma.config.ts`; run Prisma commands from the server package or use scripts that pass `--config prisma.config.ts`.
- The Prisma schema directory is `apps/server/prisma/schema/`, split into multiple `.prisma` files.
- Prisma client output is `apps/server/src/generated/prisma`, is gitignored, and may be absent after a clean checkout; import it as `../generated/prisma/client`, never `@prisma/client`.
- `PrismaService` uses `@prisma/adapter-pg` (`PrismaPg`) and `DATABASE_URL`; inject `apps/server/src/prisma/prisma.service.ts` instead of constructing Prisma clients directly.
- `Parcela.geom` is `Unsupported("geometry(Polygon, 4326)")`; geometry reads/writes use raw SQL/PostGIS patterns in `apps/server/src/parcela/parcela.service.ts`.
- Local DB must be PostgreSQL with PostGIS. The root `docker-compose.yaml` only defines the `db` service (`postgis/postgis:17-master`, same image as production).
- Schema changes go through versioned migrations in `apps/server/prisma/migrations/`: create them with `pnpm server:prisma:migrate:dev` and apply them with `pnpm server:prisma:migrate:deploy`. Never use `prisma db push`.
- `0_init` creates the PostGIS extension and the schema; `1_seed_datos_iniciales` seeds `Pais`, `Provincia`, `Poblacion` (Portugal and Spain) and the `EF 3.1` `MetodoImpacto`. A fresh DB gets reference data just by applying migrations.

## Backend Notes

- `ConfigModule.forRoot({ envFilePath: ['../../.env', '.env'] })` loads `.env` from repo root or `apps/server`; `.env.example` sets `PORT=8000` even though Nest defaults to `3000`.
- Vite dev proxy targets `http://localhost:8000` and strips `/api`, so local backend should use `PORT=8000` for frontend integration.
- Swagger is served by `src/main.ts` at `/docs`; `apps/server/nest-cli.json` enables the `@nestjs/swagger` plugin.
- Nest build copies `src/templates/*.hbs` and `src/ai/prompts/*.hbs` into `dist/src`; keep report/prompt assets under those paths.
- Server TypeScript uses `module`/`moduleResolution: "nodenext"`; common package also uses NodeNext and explicit `.js` extensions in source re-exports.
- `ResultadoImpacto.datos` has two stored shapes: v1 (the five fixed `impacto_*` lists from `POST /capture`) and v2 (free stages `categorias` + `total`, from `PUT /ingesta/capture/:exportacionId`, `versionDatos = 2`). Never read `datos` directly: use `leerImpacto` from `common/etapas` (stages + total; v1 converted on read, stored v1 data is never migrated). Comparisons match stages by `clave`; a missing stage is absent, not 0. v1 stages keep their translated labels; v2 stage names are data.
- Ingest v2 (`apps/server/src/ingesta/`): `x-api-key` checked against `CAPTURE_INGESTA_API_KEY` (unset → 503), own body parser (`ingesta-body.middleware.ts`, 32 MB, registered in `main.ts` before Nest's), errors as `{ code, message }`, idempotent by `exportacionId` (`EnvioCapture`, body fingerprint). One result per parcel and campaign (a new one replaces the old). `GET /envios/:exportacionId` is the stable link the web opens at `/envios/:exportacionId`.
- Backend Jest only matches `apps/server/src/**/*.spec.ts`; it maps `common/*` to `packages/common/src/*.ts`, which `apps/server/test/transform-common.cjs` transpiles to CommonJS (ts-jest would emit ESM there). Only `@openrouter/sdk` uses a CJS mock, in `apps/server/test/mocks`.

## Frontend Notes

- TailwindCSS 4 is wired through `@tailwindcss/vite`; there is no `tailwind.config.js`.
- DaisyUI 5 is configured in CSS via `@plugin "daisyui"` and the custom `acv` theme in `apps/web/src/index.css`.
- Shared UI components live in `apps/web/src/components/ui` (catalog route `/dev/ui`, dev builds only). ESLint `no-restricted-syntax` rejects DaisyUI component classes covered by the library outside that folder.
- `pnpm screenshots` (`utils/responsive-screenshots.mjs`) captures every view at mobile/tablet/desktop sizes into `utils/screenshots/` (gitignored); it needs web and backend running plus `SHOTS_EMAIL`/`SHOTS_PASSWORD`.
- `pnpm docs:screenshots` (`utils/docs-screenshots.mjs`) regenerates the LCA Compare images in lca-stack's `docs/static/img/lca-compare/` (`DOCS_DIR`, default `../lca-stack/docs`; same requirements, plus `pdftoppm`), with the numbered red markers the user manual (`docs/lca-compare/uso/` in lca-stack) cites; organization shots are skipped unless the account administers an organization with members and has a pending access request; the ER diagram is hand-maintained in `utils/docs-er.html` from the Prisma schema. Review the images before committing: they show the account's data.
- `apps/web/tsconfig.app.json` is strict and enables `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUncheckedSideEffectImports`, `noImplicitOverride`, and `noUncheckedIndexedAccess` (the last makes `arr[i]`/`obj[k]` return `T | undefined`, so index reads need null guards).
- Production Nginx (`apps/web/nginx.conf`, rendered as an envsubst template) proxies `/api/` to `lca-compare-backend:3000/` (except `/api/capture`, blocked with 403 because the v1 ingest is only accepted inside the Docker network; `/api/ingesta/` has its own block with `client_max_body_size 32m` for the v2 ingest from LCA-Capture). It has no routes to LCA-Bridge: `/calc`, `CALC_API_KEY` and the Uptime Kuma vhost were removed.
- The backend upstream uses `server <name> resolve` with Docker's DNS (`resolver 127.0.0.11`), so nginx starts even if the backend is missing (502) and follows IP changes when a service is recreated; this needs nginx >= 1.27.3 (`nginx:alpine`).

## Deploy And Infra

- `.github/workflows/build.yml` (push to `main` or `develop`, push of a `v*` tag, or manual dispatch) first runs a `checks` job (server eslint without `--fix`, web lint, server Jest) and only then builds and pushes `lca-compare-backend` and `lca-compare-frontend` to `ghcr.io/quercus-uex/`, tagged with the branch name (`main`/`develop`) and `sha-<hash>` on branch pushes; a `vX.Y.Z` git tag publishes `X.Y.Z`, `X.Y` and `sha-<hash>` (`flavor: latest=false`, so no `latest`). `.github/workflows/ghcr-cleanup.yml` (weekly, or manual with `dry-run` defaulting to true) uses `dataaxiom/ghcr-cleanup-action` to keep the 10 newest `sha-*` images and never deletes images tagged `main`, `develop`, `1.3.0` (pinned by the demo) or `*.*` (wildcard-match's default separator is `/`, so `*.*` matches any tag with a dot). There is no deploy workflow: GitHub Actions never connects to the server.
- This repo only deploys LCA-Compare: LCA-Bridge, openLCA IPC and LCA-Capture are deployed elsewhere, and nothing about them belongs in `deploy/`.
- Production runs `deploy/compose.yaml` (project `lca-compare`) from `~/lca-compare` on the server, next to `deploy/backup.sh` and a `.env` based on `deploy/.env.example`. Services: `db`, `migrate`, `lca-compare-backend`, `lca-compare-frontend`, `db-backup`. Required vars use `${VAR:?}`, so compose fails fast when one is missing; `TAG` selects the image tag. Every service uses the `x-logging` anchor (json-file, 5 x 10 MB). Servers migrated from the old `lca-platform` project copied their data into `lca-compare_postgres` (see the deploy docs).
- `migrate` reuses the backend image to run `prisma migrate deploy` and exits; `lca-compare-backend` waits for it with `service_completed_successfully`, so the backend does not start if a migration fails (check `docker compose logs migrate`).
- Only the frontend publishes a port (`80:80`); every other service is reachable only on the project network `lca-compare_default`.
- Deploy from a local clone with `DEPLOY_HOST=user@server deploy/deploy.sh <X.Y.Z|main>`: it takes `deploy/compose.yaml` and `deploy/backup.sh` from git tag `vX.Y.Z` (or `origin/main`), uploads them over SSH to `~/lca-compare` (`DEPLOY_DIR`), pulls with the new compose before touching anything, sets `TAG` in the server `.env`, then runs `up -d --remove-orphans` and `image prune -f`. It refuses refs without `deploy/backup.sh`. `backup.sh` is rewritten in place (not moved) because `db-backup` bind-mounts the file. Create the first admin with `docker compose run --rm lca-compare-backend node apps/server/dist/src/scripts/create-admin.js --email=... --password=... --nombre=... --apellidos=...`.
- Backend Docker builds `common` first, runs Prisma generate, builds Nest, and installs only Playwright's `chromium-headless-shell` (`--only-shell --with-deps`) on `node:22-bookworm-slim` (plus `openssl` for Prisma's schema engine) for report generation; `chromium.launch()` must stay headless. The image includes `apps/server/prisma` (schema and migrations) and the Prisma CLI.
- `deploy/demo/` is a separate, temporary demo stack (project `lca-compare-demo`: `db`, `migrate`, backend, frontend on `DEMO_PORT`, default 8080). `./demo.sh up` generates `.env` with random secrets, asks only for `DEMO_ADMIN_EMAIL`/`DEMO_PASSWORD`, and seeds an empty DB with `apps/server/src/scripts/seed-demo.ts` (synthetic, deterministic data from `demo-data.ts`; it refuses to run if any `Usuario` exists). `./demo.sh down` removes containers, volume and `.env`.
- The `db-backup` service has no custom image: stock `postgres:17-alpine` with `deploy/backup.sh` bind-mounted at `/opt/backup.sh` (`sh /opt/backup.sh cron` as entrypoint; it installs `aws-cli` with `apk` at start only when S3 is enabled). It runs a gzipped `pg_dump` on a cron schedule (`BACKUP_SCHEDULE`, default `0 3 * * *` UTC), plus a Sunday copy to the `weekly/` prefix. Destinations are toggled with `BACKUP_S3_ENABLED` (uploads to S3) and `BACKUP_LOCAL_ENABLED` (writes to the host dir `BACKUP_LOCAL_DIR`, default `./backups`, bind-mounted at `/backups` in the container); the script defaults both to `false` and requires at least one, while `deploy/compose.yaml` defaults S3 to `false` and local to `true`. S3 retention (7 daily + 4 weekly) is enforced by bucket lifecycle rules on `lca-compare-db/daily/` (8 days) and `lca-compare-db/weekly/` (29 days), not by code; local copies are purged by the script after each run (`BACKUP_LOCAL_DAILY_DAYS`, default 8, and `BACKUP_LOCAL_WEEKLY_DAYS`, default 29; `0` keeps them). Run a backup manually with `docker compose exec db-backup backup` or `docker compose run --rm db-backup backup`; logs via `docker compose logs db-backup`.
- Restore: download the `.sql.gz` from S3 (or take it from `BACKUP_LOCAL_DIR/daily/`), stop `lca-compare-backend` and `db-backup`, recreate the `acv` DB with the PostGIS extension, then `gunzip -c file.sql.gz | docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d acv'` and `docker compose up -d`. The dump includes `_prisma_migrations`, so `migrate` only applies newer migrations.
- Local development only uses the root `docker-compose.yaml` (DB) and `pnpm` scripts; production images are never built on the server.
