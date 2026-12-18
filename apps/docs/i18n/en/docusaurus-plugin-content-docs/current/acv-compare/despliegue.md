---
sidebar_label: 'Deployment'
sidebar_position: 2
---

# Service Deployment

LCA-Compare (database, backend, frontend, and backups) is deployed with the Docker Compose file `deploy/compose.yaml` from the repository ([https://github.com/quercus-uex/LCA-Compare](https://github.com/quercus-uex/LCA-Compare)), together with the backup script `deploy/backup.sh`. The compose file uses the images published to GitHub Container Registry (GHCR), which are public, so there is no need to clone the repository or log in to GHCR on the server. LCA Bridge, the openLCA IPC server, and LCA-Capture are deployed separately.

## Prerequisites

- On the server: Docker Engine with the Compose plugin.
- On the machine you deploy from: a clone of the repository and SSH access to the server.

## Environment Variables

The first time, create the deployment directory on the server with its `.env`, starting from `deploy/.env.example`:

```bash
mkdir ~/lca-compare && cd ~/lca-compare
# copy deploy/.env.example as .env
chmod 600 .env
```

Then adjust the values in `.env`:

```sh
TAG=main                                 # Image version (X.Y.Z or main); updated by deploy/deploy.sh

DB_USER=                                 # Database user
DB_PASSWORD=                             # Database password
JWT_SECRET=                              # Secret key for JWT (authentication)
OPENROUTER_API_KEY=                      # Optional. API key for OpenRouter (AI in reports)
OPENROUTER_MODEL=                        # Optional. OpenRouter model (defaults to openai/gpt-oss-120b:nitro)
MAILER_EMAIL=                            # Optional. Email account for notifications
MAILER_PASSWORD=                         # Optional. Password of the notification email account
MAILER_HOST=                             # Optional. SMTP server; empty to use Gmail
MAILER_PORT=587                          # Optional. SMTP port (465 uses implicit TLS)
DEFAULT_IMPACT_METHOD_UUID=2f995579-06bd-4681-b07c-cee3b1805b0d  # Default impact method (EF 3.1)
CAPTURE_INGESTA_API_KEY=                 # Optional. Key LCA-Capture sends in x-api-key to /api/ingesta/capture

BACKUP_SCHEDULE="0 3 * * *"              # Backup cron schedule
BACKUP_LOCAL_ENABLED=true                # Save backups to a local directory on the machine
BACKUP_LOCAL_DIR=./backups               # Local backup directory (mounted into the container as /backups)
BACKUP_LOCAL_DAILY_DAYS=8                # Days to keep daily local backups (0 = never delete)
BACKUP_LOCAL_WEEKLY_DAYS=29              # Days to keep weekly local backups (0 = never delete)
BACKUP_S3_ENABLED=false                  # Upload backups to the S3 bucket
BACKUP_S3_ENDPOINT=                      # Empty for AWS S3; endpoint for S3-compatible providers
BACKUP_S3_REGION=eu-south-2              # Backup bucket region
BACKUP_S3_BUCKET=lca-compare-backup      # S3 bucket for backups
BACKUP_S3_ACCESS_KEY_ID=                 # Access key of the backup IAM user
BACKUP_S3_SECRET_ACCESS_KEY=             # Secret key of the backup IAM user
```

The compose file builds `DATABASE_URL` as `postgres://${DB_USER}:${DB_PASSWORD}@db:5432/acv`, so it is not set in `.env`. If a required variable is missing, `docker compose` stops and says which one.

`DB_USER`, `DB_PASSWORD`, and `JWT_SECRET` are required. Email (SMTP) and OpenRouter are optional and can be left empty:

- Without `MAILER_EMAIL` and `MAILER_PASSWORD`, no email with the password is sent to users created when their first data arrive; the ingestion is still stored and the warning is written to the backend logs.
- Without `OPENROUTER_API_KEY`, the PDF report is generated without the AI-written summary and recommendations.
- Without `CAPTURE_INGESTA_API_KEY`, LCA-Capture cannot send results: the ingest answers 503 `INGESTA_NO_CONFIGURADA`. Use a long random key and set the same one in LCA-Capture.

## Deployment

With `.env` ready on the server, deploy from your machine, in the repository clone, specifying the server and the version (a `vX.Y.Z` git tag without the `v`, or `main`):

```bash
DEPLOY_HOST=user@server deploy/deploy.sh X.Y.Z
```

The `deploy/deploy.sh` script:

1. Takes `deploy/compose.yaml` and `deploy/backup.sh` from that version and copies them over SSH to `~/lca-compare` (another directory with `DEPLOY_DIR`, relative to the home directory on the server).
2. Pulls the images for that version. If they do not exist in GHCR (for example, because the publishing workflow has not finished yet), it stops without changing anything on the server.
3. Sets `TAG` in `.env` and runs `docker compose up -d --remove-orphans`. If it fails, it shows the last lines of the `migrate` service.
4. Removes images that are no longer used (`docker image prune -f`) and shows the status of the services.

It only deploys versions that already include the script; earlier versions are deployed by hand.

On startup, the `migrate` service waits for the database and runs `prisma migrate deploy`. On an empty database it creates the schema (with the PostGIS extension) and loads the initial data: countries, provinces, towns, and the EF 3.1 impact method. On later deployments it only applies pending migrations. The backend does not start until `migrate` finishes successfully; if it fails, check `docker compose logs migrate`.

## Create an Administrator User

After the first startup, create the first administrator with the backend script, in a one-off container (on the server, from `~/lca-compare`):

```bash
docker compose run --rm lca-compare-backend node apps/server/dist/src/scripts/create-admin.js \
  --email="admin@example.com" --password="secret" --nombre="Admin" --apellidos="Platform"
```

The script validates the email, requires a password of at least 8 characters, and checks that no user with the same email already exists. To do it locally, see [Development Environment](./desarrollo.md#create-an-administrator).

## Docker Compose Structure

The `deploy/compose.yaml` file defines the `lca-compare` project with the following services:

| Service | Image | Port | Role |
|---|---|---|---|
| `db` | `postgis/postgis:17-master` | — | PostgreSQL with PostGIS |
| `migrate` | `ghcr.io/quercus-uex/lca-compare-backend` | — | Applies Prisma migrations and exits |
| `lca-compare-backend` | `ghcr.io/quercus-uex/lca-compare-backend` | — | REST API (NestJS) |
| `lca-compare-frontend` | `ghcr.io/quercus-uex/lca-compare-frontend` | 80→80 | SPA and reverse proxy (Nginx) |
| `db-backup` | `postgres:17-alpine` | — | Database backups with `backup.sh` |

### Networks

All services share the project network, `lca-compare_default`, and reach each other by service name. Only the frontend publishes a port (80); the database and backend are not reachable from outside. If you need to access PostgreSQL from another machine, use an SSH tunnel.

### Logs

All services use Docker's `json-file` driver with rotation: at most 5 files of 10 MB per container. Nginx also writes to standard output, so its access log is viewed with `docker compose logs lca-compare-frontend`.

### Reverse Proxy (Nginx)

The frontend is served by Nginx, which acts as a reverse proxy with the following routing:

| Path | Destination |
|---|---|
| `/api/` | `lca-compare-backend:3000` (REST API, the `/api` prefix is removed) |
| `/api/ingesta/` | `lca-compare-backend:3000/ingesta/` (results sent by LCA-Capture; the backend requires the `x-api-key` header with the value of `CAPTURE_INGESTA_API_KEY`; body up to 32 MB) |
| `/api/capture` | Blocked (403). v1 ingestion (`POST /capture`) is only accepted inside the Docker network, directly against `lca-compare-backend:3000` |
| `/` | Statically served SPA (`index.html`) |

Nginx uses an upstream with `resolve` and Docker's internal DNS (`127.0.0.11`), with DNS cache entries valid for 10 seconds (`valid=10s`). This lets it detect IP changes when the backend is recreated and update its destination without restarting Nginx. If the backend is unavailable, `/api/` returns 502 without preventing Nginx from starting. This configuration requires Nginx 1.27.3 or later.

## CI/CD

The `.github/workflows/build.yml` workflow builds and publishes the `lca-compare-backend` and `lca-compare-frontend` images to GHCR. Before that, the `checks` job runs the backend and frontend lint and the backend tests; if they fail, nothing is published. It runs on every push to `main` or `develop`, with the branch tag and `sha-<hash>`; on every `vX.Y.Z` git tag, with `X.Y.Z`, `X.Y`, and `sha-<hash>`; and manually from GitHub. The `latest` tag is not published.

The `.github/workflows/ghcr-cleanup.yml` workflow deletes old `sha-*` images from both packages every Monday: it keeps the 10 most recent ones and never deletes those tagged `main`, `develop` or a version (including `1.3.0`, used by the demo). It also deletes untagged images. When triggered manually, by default it only shows what it would delete (*dry-run*). If it fails due to permissions, give the repository the *Admin* role in the settings of each package (*Package settings → Manage Actions access*).

GitHub Actions does not connect to the server: deployment is triggered with `deploy/deploy.sh`.

## Updating

Once the workflow has published the images for the new version, deploy it with the same command:

```bash
DEPLOY_HOST=user@server deploy/deploy.sh X.Y.Z
```

To roll back to a previous version, run the script with that version. Database migrations that were already applied are not undone.

### Migrating from the `lca-platform` Project

Up to version 1.4.0, the compose file also deployed LCA Bridge and openLCA, as the `lca-platform` project in `~/lca-platform`, and Uptime Kuma ran alongside it. The project is now called `lca-compare`, and its data volume `lca-compare_postgres`. To move an existing server over, once:

```bash
# 1. On the server: stop the old project (its data volume is kept)
docker rm -f uptime-kuma
cd ~/lca-platform && docker compose down

# 2. New directory with the .env (remove CALC_API_KEY and OLCA_DATA_DIR) and the local backups
mkdir ~/lca-compare
cp ~/lca-platform/.env ~/lca-compare/.env
mv ~/lca-platform/backups ~/lca-compare/backups

# 3. From your machine, in the clone at the new version
scp deploy/compose.yaml deploy/backup.sh user@server:lca-compare/

# 4. On the server: create the new volume and copy the data into it
cd ~/lca-compare
docker compose create db
docker run --rm -v lca-platform_postgres:/origen:ro -v lca-compare_postgres:/destino alpine cp -a /origen/. /destino/

# 5. From your machine: deploy
DEPLOY_HOST=user@server deploy/deploy.sh X.Y.Z
```

:::warning
Step 1 also stops LCA Bridge and openLCA, which are no longer part of this compose file: they stay stopped until they are deployed on their own.
:::

Once you have checked that the application shows the data, remove the old resources:

```bash
docker volume rm lca-platform_postgres uptime-kuma
rm -r ~/lca-platform
```

## Backups

The `db-backup` service performs automatic database backups. According to `BACKUP_SCHEDULE` (by default, every day at 03:00 UTC) it runs `pg_dump` against the `acv` database and gzips the output. The destination of the backups is controlled by two boolean variables, and at least one must be enabled (otherwise the `backup` command fails). If they are not set in `.env`, the compose file disables S3 and enables the local backup:

- `BACKUP_S3_ENABLED`: uploads the backup to `s3://<bucket>/lca-compare-db/daily/`. On Sundays it also copies the backup to the `lca-compare-db/weekly/` prefix.
- `BACKUP_LOCAL_ENABLED`: saves the backup to a local directory on the machine. The directory is set with `BACKUP_LOCAL_DIR` (default `./backups`, relative to `compose.yaml`) and is mounted into the container as `/backups`. Backups are organized the same way as in S3: `daily/` and, on Sundays, `weekly/`.

If both destinations are enabled, the dump is generated once and written to both. With only S3 enabled, the backup is streamed without using disk space on the server.

Retention of the S3 backups is enforced by the bucket lifecycle rules (7 daily and 4 weekly). Local backups are purged by the script itself after each backup: it deletes daily backups older than `BACKUP_LOCAL_DAILY_DAYS` days (8 by default) and weekly backups older than `BACKUP_LOCAL_WEEKLY_DAYS` (29 by default), the same retention as in S3. With `0`, they are not deleted.

The service does not use its own image: it is the official `postgres:17-alpine` image (PostgreSQL 17 client and busybox cron) with the `backup.sh` script, which `deploy/deploy.sh` copies next to the compose file and which is mounted at `/opt/backup.sh`. The image does not include the AWS CLI: if `BACKUP_S3_ENABLED=true`, the script installs it with `apk` when the container starts, so it needs internet access. The container exposes the `backup` command, the same one cron runs.

### AWS prerequisites

This setup is only needed if `BACKUP_S3_ENABLED=true`. Before the first deployment with S3 backups, three things must be prepared in the AWS account:

**1. Create the S3 bucket.** The name must be globally unique (e.g. `lca-compare-backup`). Keep public access blocked (the default), leave versioning disabled, and pick the region you will set in `BACKUP_S3_REGION` (e.g. `eu-south-2`).

**2. Create an IAM user with minimal permissions.** Create a policy with this JSON (adjusting the bucket name):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListBucket",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::lca-compare-backup"
    },
    {
      "Sid": "ReadWriteObjects",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::lca-compare-backup/*"
    }
  ]
}
```

Attach the policy to a new user (e.g. `acv-db-backup`) and generate an access key with the "Application running outside AWS" use case. Those two values are `BACKUP_S3_ACCESS_KEY_ID` and `BACKUP_S3_SECRET_ACCESS_KEY`.

**3. Configure the lifecycle rules (retention).** Rotation is enforced by the bucket lifecycle rules, which keep 7 daily and 4 weekly backups:

```json
{
  "Rules": [
    {
      "ID": "expire-daily",
      "Status": "Enabled",
      "Filter": { "Prefix": "lca-compare-db/daily/" },
      "Expiration": { "Days": 8 }
    },
    {
      "ID": "expire-weekly",
      "Status": "Enabled",
      "Filter": { "Prefix": "lca-compare-db/weekly/" },
      "Expiration": { "Days": 29 }
    }
  ]
}
```

They are configured once, from the console (S3 → bucket → Management → Lifecycle rules) or via CLI with administrator credentials (not the backup user's):

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket lca-compare-backup \
  --lifecycle-configuration file://lifecycle.json
```

With 8 and 29 days, at least 7 and 4 complete copies are kept, because AWS evaluates the rules only once a day.

### Manual run and verification

The `backup` command runs a backup on demand, for example to check the configuration:

```bash
# With the container running
docker compose exec db-backup backup

# Or as a one-off run
docker compose run --rm db-backup backup
```

If everything goes well you will see `Backup OK: lca-<date>.sql.gz`. Check that the backup is in its destination:

```bash
# S3
aws s3 ls s3://lca-compare-backup/lca-compare-db/daily/

# Local directory (the path configured in BACKUP_LOCAL_DIR)
ls ./backups/daily/
```

Scheduled runs are recorded in the container logs (`docker compose logs db-backup`).

### Restore

```bash
# 1. Download the backup (only if the backup is in S3; if it is in the local directory, skip this step and use that path)
aws s3 cp s3://lca-compare-backup/lca-compare-db/daily/<file>.sql.gz .

# 2. Stop the services that use the database
docker compose stop lca-compare-backend db-backup

# 3. Recreate the database with the PostGIS extension
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE acv" -c "CREATE DATABASE acv"'
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d acv -c "CREATE EXTENSION IF NOT EXISTS postgis"'

# 4. Restore and start the services again
gunzip -c <file>.sql.gz | docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d acv'
docker compose up -d
```

The backup includes the Prisma migrations table, so when the services start again `migrate` only applies the migrations created after the backup.

## Demo Instance

`deploy/demo/` contains a temporary LCA-Compare instance for presentations: database, backend, and frontend (without backups), with synthetic data. It uses the same GHCR images as production (by default, the version pinned in `deploy/demo/compose.yaml`) and is a separate Compose project, `lca-compare-demo`, so it can run alongside the production instance.

```bash
cd deploy/demo
./demo.sh up     # starts the demo and, if the database is empty, loads the data
./demo.sh down   # removes containers, volume, and .env
```

The script asks for `DEMO_ADMIN_EMAIL` and `DEMO_PASSWORD` (password of the administrator and of all sample users) if they are not in the environment. It optionally accepts `DEMO_PORT` (default `8080`), `TAG`, `OPENROUTER_API_KEY`, and `OPENROUTER_MODEL`. It generates the remaining secrets at random in `deploy/demo/.env`.

The data is deterministic: one administrator, 8 sample farmers, and about 40 plots in towns in Spain and Portugal, with several campaigns between 2021 and 2025 and their LCA results. The polygons are generated around each town, do not correspond to real plots, and no external service is called. The seed script does not run if the database already has users, so `./demo.sh up` restarts the demo without reloading it.

## Verification

After deployment, check that the services respond:

```bash
# Frontend
curl http://localhost/

# REST API (Swagger documentation)
curl http://localhost/api/docs/
```
