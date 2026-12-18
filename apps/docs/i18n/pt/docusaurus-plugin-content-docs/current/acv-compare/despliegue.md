---
sidebar_label: 'Implantação'
sidebar_position: 2
---

# Implantação do Serviço

O LCA-Compare (base de dados, backend, frontend e cópias de segurança) é implantado com o ficheiro de Docker Compose `deploy/compose.yaml` do repositório ([https://github.com/quercus-uex/LCA-Compare](https://github.com/quercus-uex/LCA-Compare)), juntamente com o script de cópias de segurança `deploy/backup.sh`. O compose usa as imagens publicadas no GitHub Container Registry (GHCR), que são públicas, pelo que no servidor não é necessário clonar o repositório nem iniciar sessão no GHCR. O LCA Bridge, o servidor IPC do openLCA e o LCA-Capture são implantados à parte.

## Requisitos prévios

- No servidor: Docker Engine com o plugin Compose.
- No equipamento a partir do qual se implanta: um clone do repositório e acesso por SSH ao servidor.

## Variáveis de Ambiente

Da primeira vez, crie no servidor o diretório da implantação com o respetivo `.env`, a partir de `deploy/.env.example`:

```bash
mkdir ~/lca-compare && cd ~/lca-compare
# copiar deploy/.env.example como .env
chmod 600 .env
```

Em seguida, ajuste os valores do `.env`:

```sh
TAG=main                                 # Versão das imagens (X.Y.Z ou main); atualizada por deploy/deploy.sh

DB_USER=                                 # Utilizador da base de dados
DB_PASSWORD=                             # Palavra-passe da base de dados
JWT_SECRET=                              # Chave secreta para JWT (autenticação)
OPENROUTER_API_KEY=                      # Opcional. Chave de API do OpenRouter (IA nos relatórios)
OPENROUTER_MODEL=                        # Opcional. Modelo do OpenRouter (por omissão openai/gpt-oss-120b:nitro)
MAILER_EMAIL=                            # Opcional. Email para envio de notificações
MAILER_PASSWORD=                         # Opcional. Palavra-passe do email de notificações
MAILER_HOST=                             # Opcional. Servidor SMTP; vazio para usar o Gmail
MAILER_PORT=587                          # Opcional. Porta SMTP (465 usa TLS direto)
DEFAULT_IMPACT_METHOD_UUID=2f995579-06bd-4681-b07c-cee3b1805b0d  # Método de impacto predefinido (EF 3.1)
CAPTURE_INGESTA_API_KEY=                 # Opcional. Chave que o LCA-Capture envia em x-api-key para /api/ingesta/capture

BACKUP_SCHEDULE="0 3 * * *"              # Cron das cópias de segurança
BACKUP_LOCAL_ENABLED=true                # Guardar as cópias num diretório local da máquina
BACKUP_LOCAL_DIR=./backups               # Diretório local das cópias (montado no contentor como /backups)
BACKUP_LOCAL_DAILY_DAYS=8                # Dias de conservação das cópias locais diárias (0 = não apagar)
BACKUP_LOCAL_WEEKLY_DAYS=29              # Dias de conservação das cópias locais semanais (0 = não apagar)
BACKUP_S3_ENABLED=false                  # Carregar as cópias para o bucket S3
BACKUP_S3_ENDPOINT=                      # Vazio para AWS S3; endpoint para fornecedores compatíveis com S3
BACKUP_S3_REGION=eu-south-2              # Região do bucket de backups
BACKUP_S3_BUCKET=lca-compare-backup      # Bucket S3 para as cópias de segurança
BACKUP_S3_ACCESS_KEY_ID=                 # Access key do utilizador IAM de backups
BACKUP_S3_SECRET_ACCESS_KEY=             # Secret key do utilizador IAM de backups
```

O compose constrói `DATABASE_URL` como `postgres://${DB_USER}:${DB_PASSWORD}@db:5432/acv`, pelo que não é definida no `.env`. Se faltar alguma variável obrigatória, o `docker compose` termina indicando qual.

São obrigatórias `DB_USER`, `DB_PASSWORD` e `JWT_SECRET`. O email (SMTP) e o OpenRouter são opcionais e podem ficar vazios:

- Sem `MAILER_EMAIL` e `MAILER_PASSWORD` não é enviado o email com a palavra-passe aos utilizadores criados ao receber os seus primeiros dados; a ingestão é guardada na mesma e o aviso fica nos logs do backend.
- Sem `OPENROUTER_API_KEY` o relatório PDF é gerado sem o resumo nem as recomendações redigidos por IA.
- Sem `CAPTURE_INGESTA_API_KEY` o LCA-Capture não pode enviar resultados: a ingestão responde 503 `INGESTA_NO_CONFIGURADA`. Use uma chave longa e aleatória e configure a mesma no LCA-Capture.

## Implantação

Com o `.env` preparado no servidor, implante a partir do seu equipamento, no clone do repositório, indicando o servidor e a versão (uma etiqueta git `vX.Y.Z`, sem o `v`, ou `main`):

```bash
DEPLOY_HOST=utilizador@servidor deploy/deploy.sh X.Y.Z
```

O script `deploy/deploy.sh`:

1. Obtém `deploy/compose.yaml` e `deploy/backup.sh` dessa versão e copia-os por SSH para `~/lca-compare` (outro diretório com `DEPLOY_DIR`, relativo à pasta pessoal no servidor).
2. Descarrega as imagens dessa versão. Se não existirem no GHCR (por exemplo, porque o workflow de publicação ainda não terminou), interrompe-se sem alterar nada no servidor.
3. Fixa `TAG` no `.env` e executa `docker compose up -d --remove-orphans`. Se falhar, mostra as últimas linhas do serviço `migrate`.
4. Apaga as imagens que já não são usadas (`docker image prune -f`) e mostra o estado dos serviços.

Só implanta versões que já incluem o script; as anteriores são implantadas manualmente.

Ao arrancar, o serviço `migrate` espera que a base de dados esteja pronta e executa `prisma migrate deploy`. Numa base de dados vazia cria o esquema (com a extensão PostGIS) e carrega os dados iniciais: países, províncias, localidades e o método de impacto EF 3.1. Nas implantações seguintes aplica apenas as migrações pendentes. O backend não arranca até que `migrate` termine corretamente; se falhar, consulte `docker compose logs migrate`.

## Criar um Utilizador Administrador

Após o primeiro arranque, crie o primeiro administrador com o script do backend, num contentor pontual (no servidor, a partir de `~/lca-compare`):

```bash
docker compose run --rm lca-compare-backend node apps/server/dist/src/scripts/create-admin.js \
  --email="admin@example.com" --password="secreto" --nombre="Admin" --apellidos="Plataforma"
```

O script valida o email, exige uma palavra-passe de pelo menos 8 caracteres e verifica se já existe um utilizador com o mesmo email. Para o fazer localmente, consulte [Ambiente de desenvolvimento](./desarrollo.md#criar-um-administrador).

## Estrutura do Docker Compose

O ficheiro `deploy/compose.yaml` define o projeto `lca-compare` com os seguintes serviços:

| Serviço | Imagem | Porta | Função |
|---|---|---|---|
| `db` | `postgis/postgis:17-master` | — | PostgreSQL com PostGIS |
| `migrate` | `ghcr.io/quercus-uex/lca-compare-backend` | — | Aplica as migrações do Prisma e termina |
| `lca-compare-backend` | `ghcr.io/quercus-uex/lca-compare-backend` | — | API REST (NestJS) |
| `lca-compare-frontend` | `ghcr.io/quercus-uex/lca-compare-frontend` | 80→80 | SPA e proxy inverso (Nginx) |
| `db-backup` | `postgres:17-alpine` | — | Cópias de segurança da base de dados com `backup.sh` |

### Redes

Todos os serviços partilham a rede do projeto, `lca-compare_default`, e comunicam pelo nome do serviço. Apenas o frontend publica uma porta (80); a base de dados e o backend não são acessíveis a partir do exterior. Se precisar de aceder ao PostgreSQL a partir de outra máquina, use um túnel SSH.

### Logs

Todos os serviços usam o driver `json-file` do Docker com rotação: no máximo 5 ficheiros de 10 MB por contentor. O Nginx também escreve na saída padrão, pelo que os seus acessos se consultam com `docker compose logs lca-compare-frontend`.

### Proxy Inverso (Nginx)

O frontend é servido com Nginx, que atua como proxy inverso com o seguinte encaminhamento:

| Caminho | Destino |
|---|---|
| `/api/` | `lca-compare-backend:3000` (API REST, o prefixo `/api` é removido) |
| `/api/ingesta/` | `lca-compare-backend:3000/ingesta/` (resultados enviados pelo LCA-Capture; o backend exige o cabeçalho `x-api-key` com o valor de `CAPTURE_INGESTA_API_KEY`; corpo até 32 MB) |
| `/api/capture` | Bloqueada (403). A ingestão v1 (`POST /capture`) só é admitida dentro da rede do Docker, diretamente contra `lca-compare-backend:3000` |
| `/` | SPA servida estaticamente (`index.html`) |

O Nginx usa um upstream com `resolve` e o DNS interno do Docker (`127.0.0.11`), com uma cache DNS válida durante 10 segundos (`valid=10s`). Assim deteta as alterações de IP do backend quando é recriado e atualiza o seu destino sem reiniciar o Nginx. Se o backend não estiver disponível, `/api/` devolve 502 sem impedir o arranque do Nginx. Esta configuração requer Nginx 1.27.3 ou superior.

## CI/CD

O workflow `.github/workflows/build.yml` constrói e publica no GHCR as imagens `lca-compare-backend` e `lca-compare-frontend`. Antes, o job `checks` executa o lint do backend e do frontend e os testes do backend; se falharem, não é publicado nada. É executado em cada push para `main` ou `develop`, com a etiqueta do ramo e `sha-<hash>`; em cada etiqueta git `vX.Y.Z`, com `X.Y.Z`, `X.Y` e `sha-<hash>`; e manualmente a partir do GitHub. A etiqueta `latest` não é publicada.

O workflow `.github/workflows/ghcr-cleanup.yml` apaga todas as segundas-feiras as imagens `sha-*` antigas de ambos os pacotes: conserva as 10 mais recentes e nunca apaga as que têm a etiqueta `main`, `develop` ou uma versão (incluindo a `1.3.0`, usada pela demo). Também apaga as imagens sem etiqueta. Quando é lançado manualmente, por omissão apenas mostra o que apagaria (*dry-run*). Se falhar por falta de permissões, atribua ao repositório a função *Admin* na configuração de cada pacote (*Package settings → Manage Actions access*).

O GitHub Actions não se liga ao servidor: a implantação é lançada com `deploy/deploy.sh`.

## Atualização

Quando o workflow tiver publicado as imagens da nova versão, implante-a com o mesmo comando:

```bash
DEPLOY_HOST=utilizador@servidor deploy/deploy.sh X.Y.Z
```

Para voltar a uma versão anterior, execute o script com essa versão. As migrações da base de dados já aplicadas não são revertidas.

### Migração a partir do projeto `lca-platform`

Até à versão 1.4.0, o compose implantava também o LCA Bridge e o openLCA, como projeto `lca-platform` em `~/lca-platform`, e o Uptime Kuma corria ao seu lado. Agora o projeto chama-se `lca-compare` e o seu volume de dados, `lca-compare_postgres`. Para migrar um servidor existente, uma única vez:

```bash
# 1. No servidor: parar o projeto antigo (o seu volume de dados é conservado)
docker rm -f uptime-kuma
cd ~/lca-platform && docker compose down

# 2. Diretório novo com o .env (remova CALC_API_KEY e OLCA_DATA_DIR) e as cópias locais
mkdir ~/lca-compare
cp ~/lca-platform/.env ~/lca-compare/.env
mv ~/lca-platform/backups ~/lca-compare/backups

# 3. A partir do seu equipamento, no clone com a nova versão
scp deploy/compose.yaml deploy/backup.sh utilizador@servidor:lca-compare/

# 4. No servidor: criar o volume novo e copiar os dados para ele
cd ~/lca-compare
docker compose create db
docker run --rm -v lca-platform_postgres:/origen:ro -v lca-compare_postgres:/destino alpine cp -a /origen/. /destino/

# 5. A partir do seu equipamento: implantar
DEPLOY_HOST=utilizador@servidor deploy/deploy.sh X.Y.Z
```

:::warning
O passo 1 também interrompe o LCA Bridge e o openLCA, que deixam de fazer parte deste compose: ficam parados até serem implantados por conta própria.
:::

Depois de verificar que a aplicação mostra os dados, apague os recursos antigos:

```bash
docker volume rm lca-platform_postgres uptime-kuma
rm -r ~/lca-platform
```

## Cópias de segurança

O serviço `db-backup` realiza cópias de segurança automáticas da base de dados. De acordo com `BACKUP_SCHEDULE` (por predefinição, todos os dias às 03:00 UTC) executa `pg_dump` sobre a base `acv` e comprime o resultado com gzip. O destino das cópias controla-se com duas variáveis booleanas, e pelo menos uma deve estar ativada (caso contrário, o comando `backup` termina com erro). Se não forem definidas no `.env`, o compose desativa o S3 e ativa a cópia local:

- `BACKUP_S3_ENABLED`: carrega a cópia para `s3://<bucket>/lca-compare-db/daily/`. Aos domingos copia ainda o backup para o prefixo `lca-compare-db/weekly/`.
- `BACKUP_LOCAL_ENABLED`: guarda a cópia num diretório local da máquina. O diretório define-se com `BACKUP_LOCAL_DIR` (predefinição `./backups`, relativo ao `compose.yaml`) e é montado no contentor como `/backups`. As cópias organizam-se da mesma forma que no S3: `daily/` e, aos domingos, `weekly/`.

Se ambos os destinos estiverem ativos, o dump é gerado uma única vez e escrito nos dois. Com apenas o S3 ativo, a cópia é carregada em streaming, sem ocupar disco no servidor.

A retenção das cópias no S3 é aplicada pelas lifecycle rules do bucket (7 diárias e 4 semanais). As cópias locais são purgadas pelo próprio script após cada cópia: apaga as diárias com mais de `BACKUP_LOCAL_DAILY_DAYS` dias (8 por omissão) e as semanais com mais de `BACKUP_LOCAL_WEEKLY_DAYS` (29 por omissão), a mesma retenção que no S3. Com `0` não são apagadas.

O serviço não usa uma imagem própria: é a imagem oficial `postgres:17-alpine` (cliente PostgreSQL 17 e cron do busybox) com o script `backup.sh`, que `deploy/deploy.sh` copia para junto do compose e que é montado em `/opt/backup.sh`. A imagem não inclui o AWS CLI: se `BACKUP_S3_ENABLED=true`, o script instala-o com `apk` ao arrancar o contentor, pelo que precisa de acesso à internet. O contentor expõe o comando `backup`, o mesmo que o cron executa.

### Configuração prévia na AWS

Esta configuração só é necessária se `BACKUP_S3_ENABLED=true`. Antes da primeira implantação com backups em S3, é necessário preparar três coisas na conta AWS:

**1. Criar o bucket S3.** O nome deve ser globalmente único (p. ex. `lca-compare-backup`). Mantenha o bloqueio de acesso público ativado (é a predefinição), deixe o versionamento desativado e escolha a região que usará em `BACKUP_S3_REGION` (p. ex. `eu-south-2`).

**2. Criar um utilizador IAM com permissões mínimas.** Crie uma política com este JSON (ajustando o nome do bucket):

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

Atribua a política a um novo utilizador (p. ex. `acv-db-backup`) e gere uma access key com o caso de uso "Application running outside AWS". Esses dois valores são `BACKUP_S3_ACCESS_KEY_ID` e `BACKUP_S3_SECRET_ACCESS_KEY`.

**3. Configurar as regras de ciclo de vida (retenção).** A rotação é aplicada pelas lifecycle rules do bucket, que conservam 7 cópias diárias e 4 semanais:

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

Configuram-se uma única vez, na consola (S3 → bucket → Management → Lifecycle rules) ou por CLI com credenciais de administrador (não as do utilizador de backups):

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket lca-compare-backup \
  --lifecycle-configuration file://lifecycle.json
```

Com 8 e 29 dias, conservam-se pelo menos 7 e 4 cópias completas, porque a AWS avalia as regras apenas uma vez por dia.

### Execução manual e verificação

O comando `backup` lança uma cópia a pedido, por exemplo para verificar a configuração:

```bash
# Com o contentor em execução
docker compose exec db-backup backup

# Ou como execução pontual
docker compose run --rm db-backup backup
```

Se tudo correr bem verá `Backup OK: lca-<data>.sql.gz`. Verifique que a cópia está no seu destino:

```bash
# S3
aws s3 ls s3://lca-compare-backup/lca-compare-db/daily/

# Diretório local (o caminho configurado em BACKUP_LOCAL_DIR)
ls ./backups/daily/
```

As execuções programadas ficam registadas nos logs do contentor (`docker compose logs db-backup`).

### Restauro

```bash
# 1. Descarregar o backup (apenas se a cópia estiver no S3; se estiver no diretório local, salte este passo e use esse caminho)
aws s3 cp s3://lca-compare-backup/lca-compare-db/daily/<ficheiro>.sql.gz .

# 2. Parar os serviços que usam a base de dados
docker compose stop lca-compare-backend db-backup

# 3. Recriar a base de dados com a extensão PostGIS
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE acv" -c "CREATE DATABASE acv"'
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d acv -c "CREATE EXTENSION IF NOT EXISTS postgis"'

# 4. Restaurar e voltar a levantar os serviços
gunzip -c <ficheiro>.sql.gz | docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d acv'
docker compose up -d
```

A cópia inclui a tabela de migrações do Prisma, pelo que, ao voltar a levantar os serviços, `migrate` aplica apenas as migrações posteriores à cópia.

## Instância de demonstração

`deploy/demo/` contém uma instância temporária do LCA-Compare para apresentações: base de dados, backend e frontend (sem cópias de segurança), com dados sintéticos. Usa as mesmas imagens do GHCR que a produção (por omissão, a versão fixada em `deploy/demo/compose.yaml`) e é um projeto Compose à parte, `lca-compare-demo`, pelo que pode coexistir com a instância de produção.

```bash
cd deploy/demo
./demo.sh up     # arranca a demo e, se a base de dados estiver vazia, carrega os dados
./demo.sh down   # elimina contentores, volume e .env
```

O script pede `DEMO_ADMIN_EMAIL` e `DEMO_PASSWORD` (palavra-passe do administrador e de todos os utilizadores de exemplo) se não estiverem no ambiente. Opcionalmente aceita `DEMO_PORT` (por omissão `8080`), `TAG`, `OPENROUTER_API_KEY` e `OPENROUTER_MODEL`. Os restantes segredos são gerados aleatoriamente em `deploy/demo/.env`.

Os dados são deterministas: um administrador, 8 agricultores de exemplo e cerca de 40 parcelas em municípios de Espanha e Portugal, com várias campanhas entre 2021 e 2025 e os respetivos resultados de ACV. Os polígonos são gerados à volta de cada município, não correspondem a parcelas reais e não é chamado nenhum serviço externo. O script de carga não é executado se a base de dados já tiver utilizadores, pelo que `./demo.sh up` reinicia a demo sem a voltar a carregar.

## Verificação

Depois de implantado, verifique se os serviços respondem:

```bash
# Frontend
curl http://localhost/

# API REST (documentação Swagger)
curl http://localhost/api/docs/
```
