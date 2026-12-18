#!/usr/bin/env bash
# Despliega una versión de LCA-Compare en el servidor por SSH, desde un clon del repositorio.
#
#   DEPLOY_HOST=usuario@servidor deploy/deploy.sh 1.5.0   # etiqueta git v1.5.0
#   DEPLOY_HOST=usuario@servidor deploy/deploy.sh main    # rama main de origin
#
# Copia al servidor compose.yaml y backup.sh de esa versión, descarga sus imágenes,
# fija TAG en el .env y actualiza los servicios. Si las imágenes no existen en ghcr,
# el servidor queda como estaba. El .env del servidor se prepara a mano la primera vez.
#
# Opcional: DEPLOY_DIR, directorio en el servidor relativo al home (por defecto lca-compare).
set -euo pipefail

version="${1:-}"
host="${DEPLOY_HOST:-}"
dir="${DEPLOY_DIR:-lca-compare}"

if [[ -z "$version" || -z "$host" ]]; then
  echo "Uso: DEPLOY_HOST=usuario@servidor $0 <X.Y.Z|main>" >&2
  exit 1
fi

cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"

if [[ "$version" == main ]]; then
  git fetch --quiet origin main
  ref=origin/main
elif [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  ref="v$version"
  git fetch --quiet origin "refs/tags/$ref:refs/tags/$ref"
else
  echo "Versión no válida: $version (usa X.Y.Z o main)" >&2
  exit 1
fi

if ! git cat-file -e "$ref:deploy/backup.sh" 2>/dev/null; then
  echo "La versión $version es anterior a este script: despliégala a mano." >&2
  exit 1
fi

echo "Copiando compose.yaml y backup.sh de $ref a $host:$dir..."
git archive --format=tar "$ref" deploy/compose.yaml deploy/backup.sh |
  ssh "$host" "mkdir -p '$dir/.nuevo' && tar -x -C '$dir/.nuevo' --strip-components=1"

ssh "$host" bash -s -- "$dir" "$version" <<'REMOTO'
set -euo pipefail
cd "$1"
version="$2"

if [[ ! -f .env ]]; then
  echo "Falta $PWD/.env: créalo a partir de deploy/.env.example." >&2
  exit 1
fi

# Primero las imágenes, con el compose nuevo: si falla, no se toca nada
TAG="$version" docker compose -f .nuevo/compose.yaml --project-directory . pull

mv .nuevo/compose.yaml compose.yaml
# Reescrito en el sitio: db-backup lo monta como fichero y no vería un fichero nuevo
cat .nuevo/backup.sh > backup.sh
rm -r .nuevo

if grep -q '^TAG=' .env; then
  sed -i "s/^TAG=.*/TAG=$version/" .env
else
  echo "TAG=$version" >> .env
fi

if ! docker compose up -d --remove-orphans; then
  echo "Fallo al levantar los servicios. Últimas líneas de migrate:" >&2
  docker compose logs --tail=50 migrate >&2
  exit 1
fi

docker image prune -f
docker compose ps
REMOTO

echo "LCA-Compare $version desplegado en $host."
