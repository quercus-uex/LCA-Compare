---
sidebar_label: 'Administração'
sidebar_position: 6
---

# Administração

Esta página destina-se aos **administradores da plataforma**. Se a sua conta não tiver esse perfil, não verá esta
secção na aplicação.

Ao iniciar sessão como administrador entra diretamente no painel. Para voltar a ele mais tarde, abra **A minha conta**
(o ícone do canto superior direito) e clique em **Administração**.

## Como está organizado o painel

<p align="center">
    <img src="/img/acv-compare/panel_admin.png" alt="Painel de administração com as suas zonas assinaladas" width="800"/>
</p>

- **(1) Menu de secções**: agrupadas em **Dados** (utilizadores, parcelas, culturas, organizações e consentimentos)
  e **Catálogos** (métodos de impacto, países, províncias e localidades). O número indica quantos registos tem
  cada uma.
- **(2) Pesquisa**: filtra os registos da secção aberta.
- **(3) Botão de criar**: adiciona um registo novo (na imagem, **Nova parcela**).
- **(4) Editar e eliminar**: o lápis abre o formulário do registo e o caixote do lixo elimina-o, após confirmação.

Os registos relacionados (proprietário, localidade, parcela…) são mostrados pelo seu nome. Ao clicar neles abre-se a
sua secção filtrada por esse registo. Nos formulários são escolhidos com uma pesquisa.

:::tip
A secção aberta e os filtros ficam guardados no endereço da página: pode recarregá-la ou partilhar a ligação com
outro administrador.
:::

## Tarefas habituais

### Criar um utilizador ou alterar a sua palavra-passe

1. Abra **Utilizadores**.
2. Clique em **Novo utilizador**, ou no lápis de um utilizador existente.
3. Preencha os dados. A palavra-passe deve ter pelo menos 8 caracteres; ao editar, deixe-a vazia para manter a atual.

Os utilizadores não podem alterar nem recuperar a palavra-passe por conta própria, por isso esta é a forma de lhes
dar uma nova. Lembre-se de que as contas dos agricultores são criadas automaticamente com o seu primeiro cálculo de
ACV; normalmente só terá de criar manualmente outros administradores.

### Marcar uma parcela como parcela de referência

1. Abra **Parcelas** e clique no lápis da parcela.
2. Ative **Parcela de referência** e guarde.

As parcelas de referência mostram a etiqueta «Referência» e podem ser usadas como filtro no comparador.

### Atribuir localidade às parcelas que não a têm

Uma parcela sem localidade não aparece nos filtros por país, província ou localidade do comparador. O painel avisa
quantas existem.

1. Abra **Parcelas** e ative **Só sem localidade**.
2. Edite cada parcela e escolha a sua localidade.

### Consultar organizações e consentimentos

- **Organizações**: podem ser consultadas e eliminadas. São criadas e editadas a partir da aplicação, não a partir do
  painel.
- **Consentimentos**: só de consulta, com a sua organização, utilizador, campanha e estado.

## O que acontece ao eliminar

| Se eliminar… | Acontece isto |
|---|---|
| Uma parcela | São eliminadas também as suas culturas e os seus resultados de impacto. |
| Uma cultura | É eliminado também o seu resultado de impacto. |
| Uma organização | São eliminados os seus pedidos e consentimentos, e os seus membros recebem um aviso. |
| Um utilizador com parcelas | Não é permitido. Elimine ou reatribua primeiro as suas parcelas. |
| Um utilizador que administra organizações | Não é permitido. Primeiro tem de as transferir ou eliminar. |
| Um país com províncias, uma província com localidades ou uma localidade com parcelas | Não é permitido. |
| Um método de impacto com resultados | Não é permitido. |

Quando uma eliminação não é permitida, o painel explica o motivo. As eliminações não podem ser desfeitas.

Como medida de segurança, um administrador não pode eliminar a sua própria conta nem retirar a si próprio o perfil de
administrador.
