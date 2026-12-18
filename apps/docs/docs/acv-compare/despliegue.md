---
sidebar_label: 'Despliegue'
sidebar_position: 2
---

# Despliegue del servicio

LCA-Compare (base de datos, backend, frontend y copias de seguridad) se despliega con el archivo de Docker Compose
`deploy/compose.yaml` del repositorio ([https://github.com/quercus-uex/LCA-Compare](https://github.com/quercus-uex/LCA-Compare)),
junto con el script de copias de seguridad `deploy/backup.sh`. El compose usa las imágenes publicadas en GitHub
Container Registry (GHCR), que son públicas, así que en el servidor no hace falta clonar el repositorio ni iniciar
sesión en GHCR. LCA Bridge, el servidor IPC de openLCA y LCA-Capture se despliegan aparte.

## Requisitos previos

- En el servidor: Docker Engine con el plugin Compose.
- En el equipo desde el que se despliega: un clon del repositorio y acceso por SSH al servidor.

## Variables de entorno

La primera vez, crea en el servidor el directorio del despliegue con su `.env`, partiendo de `deploy/.env.example`:

```bash
mkdir ~/lca-compare && cd ~/lca-compare
# copiar deploy/.env.example como .env
chmod 600 .env
```

A continuación, ajusta los valores del `.env`:

```sh
TAG=main                                 # Versión de las imágenes (X.Y.Z o main); la actualiza deploy/deploy.sh

DB_USER=                                 # Usuario de la base de datos
DB_PASSWORD=                             # Contraseña de la base de datos
JWT_SECRET=                              # Clave secreta para JWT (autenticación)
OPENROUTER_API_KEY=                      # Opcional. Clave de API para OpenRouter (IA en informes)
OPENROUTER_MODEL=                        # Opcional. Modelo de OpenRouter (por defecto openai/gpt-oss-120b:nitro)
MAILER_EMAIL=                            # Opcional. Email para envío de notificaciones
MAILER_PASSWORD=                         # Opcional. Contraseña del email para notificaciones
MAILER_HOST=                             # Opcional. Servidor SMTP; vacío para usar Gmail
MAILER_PORT=587                          # Opcional. Puerto SMTP (465 usa TLS directo)
DEFAULT_IMPACT_METHOD_UUID=2f995579-06bd-4681-b07c-cee3b1805b0d  # Método de impacto por defecto (EF 3.1)
CAPTURE_INGESTA_API_KEY=                 # Opcional. Clave que LCA-Capture envía en x-api-key a /api/ingesta/capture

BACKUP_SCHEDULE="0 3 * * *"              # Cron de las copias de seguridad
BACKUP_LOCAL_ENABLED=true                # Guardar las copias en un directorio local de la máquina
BACKUP_LOCAL_DIR=./backups               # Directorio local para las copias (montado en el contenedor como /backups)
BACKUP_LOCAL_DAILY_DAYS=8                # Días que se conservan las copias locales diarias (0 = no borrar)
BACKUP_LOCAL_WEEKLY_DAYS=29              # Días que se conservan las copias locales semanales (0 = no borrar)
BACKUP_S3_ENABLED=false                  # Subir las copias al bucket S3
BACKUP_S3_ENDPOINT=                      # Vacío para AWS S3; endpoint para proveedores S3-compatibles
BACKUP_S3_REGION=eu-south-2              # Región del bucket de backups
BACKUP_S3_BUCKET=lca-compare-backup      # Bucket S3 para las copias de seguridad
BACKUP_S3_ACCESS_KEY_ID=                 # Access key del usuario IAM de backups
BACKUP_S3_SECRET_ACCESS_KEY=             # Secret key del usuario IAM de backups
```

El compose construye `DATABASE_URL` como `postgres://${DB_USER}:${DB_PASSWORD}@db:5432/acv`, por lo que no se
define en el `.env`. Si falta alguna variable obligatoria, `docker compose` se detiene indicando cuál.

Son obligatorias `DB_USER`, `DB_PASSWORD` y `JWT_SECRET`. El correo (SMTP) y OpenRouter son opcionales y pueden
dejarse vacíos:

- Sin `MAILER_EMAIL` y `MAILER_PASSWORD` no se envía el correo con la contraseña a los usuarios que se crean al
  recibir sus primeros datos; la ingesta se guarda igualmente y el aviso queda en los logs del backend.
- Sin `OPENROUTER_API_KEY` el informe PDF se genera sin el resumen ni las recomendaciones redactados por IA.
- Sin `CAPTURE_INGESTA_API_KEY` LCA-Capture no puede enviar resultados: la ingesta responde 503
  `INGESTA_NO_CONFIGURADA`. Usa una clave larga y aleatoria, y pon la misma en LCA-Capture.

## Despliegue

Con el `.env` preparado en el servidor, despliega desde tu equipo, en el clon del repositorio, indicando el servidor
y la versión (una etiqueta git `vX.Y.Z`, sin la `v`, o `main`):

```bash
DEPLOY_HOST=usuario@servidor deploy/deploy.sh X.Y.Z
```

El script `deploy/deploy.sh`:

1. Toma `deploy/compose.yaml` y `deploy/backup.sh` de esa versión y los copia por SSH a `~/lca-compare` (otro
   directorio con `DEPLOY_DIR`, relativo al home del servidor).
2. Descarga las imágenes de esa versión. Si no existen en GHCR (por ejemplo, porque el workflow de publicación aún no
   ha terminado), se detiene sin cambiar nada en el servidor.
3. Fija `TAG` en el `.env` y ejecuta `docker compose up -d --remove-orphans`. Si falla, muestra las últimas líneas del
   servicio `migrate`.
4. Borra las imágenes que ya no se usan (`docker image prune -f`) y muestra el estado de los servicios.

Solo despliega versiones que ya incluyen el script; las anteriores se despliegan a mano.

Al arrancar, el servicio `migrate` espera a que la base de datos esté lista y ejecuta `prisma migrate deploy`. En una
base de datos vacía crea el esquema (con la extensión PostGIS) y carga los datos iniciales: países, provincias,
poblaciones y el método de impacto EF 3.1. En los despliegues siguientes solo aplica las migraciones pendientes. El
backend no arranca hasta que `migrate` termina correctamente; si falla, revisa `docker compose logs migrate`.

## Crear un usuario administrador

Tras el primer arranque, da de alta el primer administrador con el script del backend, en un contenedor puntual
(en el servidor, desde `~/lca-compare`):

```bash
docker compose run --rm lca-compare-backend node apps/server/dist/src/scripts/create-admin.js \
  --email="admin@example.com" --password="secreto" --nombre="Admin" --apellidos="Plataforma"
```

El script valida el email, exige una contraseña de al menos 8 caracteres y comprueba que no exista ya un usuario con
el mismo correo. Para hacerlo en local, consulta [Entorno de desarrollo](./desarrollo.md#crear-un-administrador).

## Estructura del Docker Compose

El archivo `deploy/compose.yaml` define el proyecto `lca-compare` con los siguientes servicios:

| Servicio | Imagen | Puerto | Función |
|---|---|---|---|
| `db` | `postgis/postgis:17-master` | — | PostgreSQL con PostGIS |
| `migrate` | `ghcr.io/quercus-uex/lca-compare-backend` | — | Aplica las migraciones de Prisma y termina |
| `lca-compare-backend` | `ghcr.io/quercus-uex/lca-compare-backend` | — | API REST (NestJS) |
| `lca-compare-frontend` | `ghcr.io/quercus-uex/lca-compare-frontend` | 80→80 | SPA y proxy inverso (Nginx) |
| `db-backup` | `postgres:17-alpine` | — | Copias de seguridad de la base de datos con `backup.sh` |

### Redes

Todos los servicios comparten la red del proyecto, `lca-compare_default`, y se comunican por su nombre de servicio.
Solo el frontend publica un puerto (80); la base de datos y el backend no son accesibles desde fuera. Si necesitas
acceder a PostgreSQL desde otra máquina, usa un túnel SSH.

### Logs

Todos los servicios usan el driver `json-file` de Docker con rotación: como máximo 5 ficheros de 10 MB por
contenedor. Nginx también escribe en la salida estándar, así que sus accesos se consultan con
`docker compose logs lca-compare-frontend`.

### Proxy inverso (Nginx)

El frontend se sirve con Nginx, que actúa como proxy inverso con el siguiente enrutamiento:

| Ruta | Destino |
|---|---|
| `/api/` | `lca-compare-backend:3000` (API REST, se elimina el prefijo `/api`) |
| `/api/ingesta/` | `lca-compare-backend:3000/ingesta/` (resultados enviados por LCA-Capture; el backend exige la cabecera `x-api-key` con el valor de `CAPTURE_INGESTA_API_KEY`; cuerpo de hasta 32 MB) |
| `/api/capture` | Bloqueada (403). La ingesta v1 (`POST /capture`) solo se admite dentro de la red de Docker, directamente contra `lca-compare-backend:3000` |
| `/` | SPA servida estáticamente (`index.html`) |

Nginx usa un upstream con `resolve` y el DNS interno de Docker (`127.0.0.11`), con una caché DNS válida durante
10 segundos (`valid=10s`). Así detecta los cambios de IP del backend al recrearse y actualiza su destino sin
reiniciar Nginx. Si el backend no está disponible, `/api/` devuelve 502 sin impedir que Nginx arranque.
Esta configuración requiere Nginx 1.27.3 o superior.

## CI/CD

El workflow `.github/workflows/build.yml` construye y publica en GHCR las imágenes `lca-compare-backend` y
`lca-compare-frontend`. Antes, el job `checks` ejecuta el lint del backend y del frontend y los tests del backend; si
fallan, no se publica nada. Se ejecuta en cada push a `main` o `develop`, con la etiqueta de la rama y `sha-<hash>`;
en cada etiqueta git `vX.Y.Z`, con `X.Y.Z`, `X.Y` y `sha-<hash>`; y manualmente desde GitHub. No se publica la
etiqueta `latest`.

El workflow `.github/workflows/ghcr-cleanup.yml` borra cada lunes las imágenes `sha-*` antiguas de ambos paquetes:
conserva las 10 más recientes y nunca borra las que llevan `main`, `develop` o una versión (incluida la `1.3.0`, que
usa la demo). También borra las imágenes sin etiqueta. Lanzado a mano, por defecto solo
muestra lo que borraría (*dry-run*). Si falla por permisos, da al repositorio el rol *Admin* en la configuración de
cada paquete (*Package settings → Manage Actions access*).

GitHub Actions no se conecta al servidor: el despliegue se lanza con `deploy/deploy.sh`.

## Actualización

Cuando el workflow haya publicado las imágenes de la nueva versión, despliégala con el mismo comando:

```bash
DEPLOY_HOST=usuario@servidor deploy/deploy.sh X.Y.Z
```

Para volver a una versión anterior, lanza el script con esa versión. Las migraciones de base de datos ya aplicadas no
se deshacen.

### Migración desde el proyecto `lca-platform`

Hasta la versión 1.4.0 el compose desplegaba, como proyecto `lca-platform` en `~/lca-platform`, también LCA Bridge y
openLCA, y Uptime Kuma corría a su lado. Ahora el proyecto se llama `lca-compare` y su volumen de datos,
`lca-compare_postgres`. Para pasar un servidor existente, una sola vez:

```bash
# 1. En el servidor: parar el proyecto antiguo (su volumen de datos se conserva)
docker rm -f uptime-kuma
cd ~/lca-platform && docker compose down

# 2. Directorio nuevo con el .env (quita CALC_API_KEY y OLCA_DATA_DIR) y las copias locales
mkdir ~/lca-compare
cp ~/lca-platform/.env ~/lca-compare/.env
mv ~/lca-platform/backups ~/lca-compare/backups

# 3. Desde tu equipo, en el clon con la versión nueva
scp deploy/compose.yaml deploy/backup.sh usuario@servidor:lca-compare/

# 4. En el servidor: crear el volumen nuevo y copiar en él los datos
cd ~/lca-compare
docker compose create db
docker run --rm -v lca-platform_postgres:/origen:ro -v lca-compare_postgres:/destino alpine cp -a /origen/. /destino/

# 5. Desde tu equipo: desplegar
DEPLOY_HOST=usuario@servidor deploy/deploy.sh X.Y.Z
```

:::warning
El paso 1 para también LCA Bridge y openLCA, que dejan de formar parte de este compose: quedan parados hasta que se
desplieguen por su cuenta.
:::

Cuando compruebes que la aplicación muestra los datos, borra lo antiguo:

```bash
docker volume rm lca-platform_postgres uptime-kuma
rm -r ~/lca-platform
```

## Copias de seguridad

El servicio `db-backup` realiza copias de seguridad automáticas de la base de datos. Según `BACKUP_SCHEDULE` (por
defecto, cada día a las 03:00 UTC) lanza `pg_dump` y comprime el resultado con gzip. El destino de las copias se
controla con dos variables booleanas, y al menos una debe estar activada (si no, el comando `backup` termina con
error). Si no se definen en el `.env`, el compose deja S3 desactivado y la copia local activada:

- `BACKUP_S3_ENABLED`: sube la copia a `s3://<bucket>/lca-compare-db/daily/`. Los domingos copia además el
  backup al prefijo `lca-compare-db/weekly/`.
- `BACKUP_LOCAL_ENABLED`: guarda la copia en un directorio local de la máquina. El directorio se define con
  `BACKUP_LOCAL_DIR` (por defecto `./backups`, relativo al `compose.yaml`) y se monta en el contenedor como
  `/backups`. Las copias se organizan igual que en S3: `daily/` y, los domingos, `weekly/`.

Si ambos destinos están activos, el volcado se genera una sola vez y se escribe en los dos. Con solo S3 activo, la
copia se sube en streaming, sin ocupar disco en el servidor.

La retención de las copias en S3 la aplican las lifecycle rules del bucket (7 diarias y 4 semanales). Las copias
locales las purga el propio script tras cada copia: borra las diarias con más de `BACKUP_LOCAL_DAILY_DAYS` días (8
por defecto) y las semanales con más de `BACKUP_LOCAL_WEEKLY_DAYS` (29 por defecto), la misma retención que en S3. Con
`0` no se borran.

El servicio no usa una imagen propia: es la imagen oficial `postgres:17-alpine` (cliente de PostgreSQL 17 y cron de
busybox) con el script `backup.sh`, que `deploy/deploy.sh` copia junto al compose y se monta en `/opt/backup.sh`. La
imagen no incluye AWS CLI: si `BACKUP_S3_ENABLED=true`, el script la instala con `apk` al arrancar el contenedor, por
lo que necesita salida a internet. El contenedor expone el comando `backup`, el mismo que ejecuta el cron.

### Configuración previa en AWS

Esta configuración solo es necesaria si `BACKUP_S3_ENABLED=true`. Antes del primer despliegue con backups en S3 hay
que preparar tres cosas en la cuenta de AWS:

**1. Crear el bucket S3.** El nombre debe ser único globalmente (p. ej. `lca-compare-backup`). Mantén activado el
bloqueo de acceso público (es el valor por defecto), desactiva el versionado y elige la región que usarás en
`BACKUP_S3_REGION` (p. ej. `eu-south-2`).

**2. Crear un usuario IAM con permisos mínimos.** Crea una política con este JSON (ajustando el nombre del bucket):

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

Asigna la política a un usuario nuevo (p. ej. `acv-db-backup`) y genera una access key con el caso de uso
"Application running outside AWS". Esos dos valores son `BACKUP_S3_ACCESS_KEY_ID` y
`BACKUP_S3_SECRET_ACCESS_KEY`.

**3. Configurar las reglas de ciclo de vida (retención).** La rotación la aplican las lifecycle rules del
bucket, que conservan 7 copias diarias y 4 semanales:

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

Se configuran una sola vez, desde la consola (S3 → bucket → Management → Lifecycle rules) o por CLI con credenciales
de administrador (no con las del usuario de backups):

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket lca-compare-backup \
  --lifecycle-configuration file://lifecycle.json
```

Con 8 y 29 días se conservan al menos 7 y 4 copias completas, porque AWS evalúa las reglas solo una vez al día.

### Ejecución manual y verificación

El comando `backup` lanza una copia bajo demanda, por ejemplo para comprobar la configuración:

```bash
# Con el contenedor en marcha
docker compose exec db-backup backup

# O como ejecución puntual
docker compose run --rm db-backup backup
```

Si todo va bien verás `Backup OK: lca-<fecha>.sql.gz`. Comprueba que la copia está en su destino:

```bash
# S3
aws s3 ls s3://lca-compare-backup/lca-compare-db/daily/

# Directorio local (la ruta configurada en BACKUP_LOCAL_DIR)
ls ./backups/daily/
```

Las ejecuciones programadas quedan registradas en los logs del contenedor (`docker compose logs db-backup`).

### Restauración

```bash
# 1. Descargar el backup (solo si la copia está en S3; si está en el directorio local, salta este paso y usa esa ruta)
aws s3 cp s3://lca-compare-backup/lca-compare-db/daily/<fichero>.sql.gz .

# 2. Parar los servicios que usan la base de datos
docker compose stop lca-compare-backend db-backup

# 3. Recrear la base de datos con la extensión PostGIS
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE acv" -c "CREATE DATABASE acv"'
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d acv -c "CREATE EXTENSION IF NOT EXISTS postgis"'

# 4. Restaurar y volver a levantar los servicios
gunzip -c <fichero>.sql.gz | docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d acv'
docker compose up -d
```

La copia incluye la tabla de migraciones de Prisma, por lo que al volver a levantar los servicios `migrate` solo aplica
las migraciones posteriores a la copia.

## Instancia de demostración

`deploy/demo/` contiene una instancia temporal de LCA-Compare para presentaciones: base de datos, backend y frontend
(sin copias de seguridad), con datos sintéticos. Usa las mismas imágenes de GHCR que producción
(por defecto la versión fijada en `deploy/demo/compose.yaml`) y es un proyecto Compose aparte, `lca-compare-demo`, por
lo que puede convivir con la instancia de producción.

```bash
cd deploy/demo
./demo.sh up     # arranca la demo y, si la base de datos está vacía, carga los datos
./demo.sh down   # elimina contenedores, volumen y .env
```

El script pide `DEMO_ADMIN_EMAIL` y `DEMO_PASSWORD` (contraseña del administrador y de todos los usuarios de ejemplo) si
no están en el entorno. Opcionalmente acepta `DEMO_PORT` (por defecto `8080`), `TAG`, `OPENROUTER_API_KEY` y
`OPENROUTER_MODEL`. El resto de secretos los genera al azar en `deploy/demo/.env`.

Los datos son deterministas: un administrador, 8 agricultores de ejemplo y unas 40 parcelas en municipios de España y
Portugal con varias campañas entre 2021 y 2025 y sus resultados de ACV. Los polígonos se generan alrededor de cada
municipio, no corresponden a parcelas reales y no se llama a ningún servicio externo. El script de carga no se ejecuta
si la base de datos ya tiene usuarios, así que `./demo.sh up` reinicia la demo sin volver a cargarla.

## Verificación

Una vez desplegado, comprueba que los servicios responden:

```bash
# Frontend
curl http://localhost/

# API REST (documentación Swagger)
curl http://localhost/api/docs/
```
