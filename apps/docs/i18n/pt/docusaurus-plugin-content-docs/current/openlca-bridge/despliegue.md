---
sidebar_label: 'Implantação'
sidebar_position: 2
---

# Implantação do Serviço

O LCA Bridge e o [servidor IPC do openLCA](https://github.com/GreenDelta/olca-ipc-container) são implantados à parte do LCA-Compare, com as imagens `ghcr.io/quercus-uex/lca-bridge` e `ghcr.io/quercus-uex/openlca-ipc`. O compose do LCA-Compare (`deploy/compose.yaml`) não os inclui.

## Pré-requisitos

- A base de dados do openLCA com os processos necessários já definidos. Não está incluída na imagem por motivos de licença.
- Acesso do LCA Bridge ao backend do LCA-Compare para lhe enviar os resultados (ver [Rede e Acesso](#rede-e-acesso)).

## Dados do openLCA

O servidor IPC do openLCA utiliza a base de dados para executar os cálculos de impacto ambiental. O diretório de dados do servidor é montado no contentor `openlca-ipc` como `/app/data`, e o serviço é iniciado com `-db ecoinvent`, pelo que a base de dados deve estar em `<diretório de dados>/databases/ecoinvent`. Em seguida é mostrada a estrutura do volume:

<p align="center">
    <img src="/img/openlca-bridge/volumen-olca-ipc.png" alt="Gráfico do volume openLCA" width="400"/>
</p>

:::note
O subdiretório `openlca-docker/` é um projeto Maven/Java independente que constrói a imagem do contentor do servidor IPC do openLCA. Não tem relação com o código Python do LCA Bridge.
:::

## Variáveis de Ambiente

O serviço lê a sua configuração das seguintes variáveis de ambiente (também de um ficheiro `.env` na raiz do repositório):

| Variável | Valor por defeito | Descrição |
|---|---|---|
| `OLCA_HOST` | `localhost` | Host do servidor IPC do openLCA, com ou sem esquema (`localhost` ou `http://openlca-ipc`) |
| `OLCA_PORT` | `8080` | Porta do servidor IPC do openLCA |
| `LCA_COMPARE_BASE_URL` | `http://127.0.0.1:8000` | URL base do backend do LCA-Compare para envio dos resultados (em Docker, por exemplo `http://lca-compare-backend:3000`) |
| `IMPACT_METHOD_UUID` | `20629e27-b863-4fbe-bbc2-082d3eefd1e5` | UUID do método de impacto no openLCA (EF 3.1) |
| `CALCULATION_AMOUNT` | `1` | Quantidade de produto, em kg, para a qual se calculam os impactos: com `1`, os resultados são por kg |

## Rede e Acesso

- O LCA Bridge envia os resultados para `POST /capture` do backend do LCA-Compare. O Nginx do LCA-Compare bloqueia essa rota a partir do exterior (403), pelo que o LCA Bridge tem de chegar diretamente ao backend: em Docker, ligado à rede do projeto do LCA-Compare (`lca-compare_default`) e com `LCA_COMPARE_BASE_URL=http://lca-compare-backend:3000`.
- O LCA-Compare não expõe o cálculo: o seu Nginx não tem nenhuma rota para o LCA Bridge. Se o cálculo tiver de ser acessível a partir do exterior, a implantação do LCA Bridge tem de o publicar com o seu próprio proxy e protegê-lo, por exemplo com uma chave de API no cabeçalho `x-api-key`, sem expor o servidor IPC do openLCA.

## Publicação

O workflow `.github/workflows/build.yml` do repositório do LCA Bridge publica as imagens `lca-bridge` e `openlca-ipc` em cada push para `main` (ou ao lançá-lo manualmente), com as etiquetas `main` e `sha-<hash>`.

## Execução Local com Docker Compose

O `docker-compose.yml` do repositório do LCA Bridge serve para levantar o serviço localmente construindo as imagens. A base de dados deve estar em `openlca-docker/data/databases/ecoinvent`:

```bash
docker compose up -d
```

O LCA Bridge fica na porta 3000 e o servidor IPC na 3333. Os resultados são enviados para `http://host.docker.internal:8000` (o backend do LCA-Compare em desenvolvimento), salvo se for definida `LCA_COMPARE_BASE_URL`.

## Verificação

Localmente, a partir da raiz do repositório do LCA Bridge:

```bash
# Documentação Swagger
curl http://localhost:3000/docs

# Endpoints de cálculo
curl -X POST http://localhost:3000/capture-acv \
  -H "Content-Type: application/json" \
  -d @examples/example_in.json

curl -X POST http://localhost:3000/capture-acv-coeficientes \
  -H "Content-Type: application/json" \
  -d @examples/example_in.json
```
