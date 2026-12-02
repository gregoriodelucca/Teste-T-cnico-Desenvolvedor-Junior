# PetHouse

Sistema de gerenciamento de animais para uma creche: cadastro, listagem, visualização, edição e exclusão de animais, com busca dinâmica, validações e persistência em SQLite.

---

## Sumário

- [Tecnologias](#tecnologias)
- [Funcionalidades](#funcionalidades)
- [Requisitos](#requisitos)
- [Instalação](#instalação)
- [Banco de dados: migrations e seeds](#banco-de-dados-migrations-e-seeds)
- [Login e usuários](#login-e-usuários)
- [Backup do banco](#backup-do-banco)
- [Como iniciar o servidor](#como-iniciar-o-servidor)
- [Testes](#testes)
- [Docker](#docker)
- [Rotas](#rotas)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Observações](#observações)

---

## Tecnologias

| Camada | Tecnologia | Função |
|---|---|---|
| Servidor | **Node.js** (22 LTS) | Ambiente de execução |
| Framework web | **Express 5** | Rotas, middlewares e servidor HTTP |
| Templates | **Handlebars** (`express-handlebars`) | Páginas HTML no servidor, com layout e partials |
| Banco de dados | **SQLite 3** (`sqlite3`) | Armazenamento em arquivo local |
| SQL | **SQL puro** | Consultas no `models/`, sem ORM |
| Interface | **Bootstrap 5.3** | Grid, componentes e responsividade |
| Ícones | **Bootstrap Icons** | Ícones da interface |
| Interatividade | **HTMX 2** | Busca e paginação sem recarregar a página |
| Fonte | **Inter** (`@fontsource/inter`) | Tipografia, servida localmente |
| Arquitetura | **MVC** (monolito) | `models`, `views`, `controllers`, `routes` |
| Testes | `node:assert` | Testes de banco, validação e ponta a ponta |
| Contêiner | **Docker** / **Docker Compose** | Execução isolada e persistência do banco |

Todas as bibliotecas de front-end são servidas pelo próprio sistema, então a aplicação funciona sem internet.

---

## Funcionalidades

- **Cadastro** de animais com nome, tutor, espécie, raça, porte, idade, telefone e peso.
- **Listagem** paginada (5 por página), em cartões no celular e tabela no computador.
- **Busca dinâmica** por nome do animal, por nome do tutor ou pelos dois, com mensagem para pesquisas sem resultado.
- **Visualização** completa dos dados de cada animal.
- **Edição** com o formulário preenchido.
- **Exclusão** com tela de confirmação.
- **Validações** de nome, tutor, telefone (DDD), idade (sem negativos), porte, peso e espécie.
- **Login** obrigatório para acessar qualquer página do sistema.
- **Permissões:** o *administrador* pode tudo; o *funcionário* pode consultar, cadastrar e editar, mas não excluir animais.
- **Mensagens** de sucesso (somem sozinhas) e de erro.
- **Tratamento de erros:** registros inexistentes retornam 404 e falhas do banco mostram uma página de erro.

---

## Requisitos

Para executar localmente:

- **Node.js 18 ou superior** (recomendado: 22 LTS)
- **npm** (instalado junto com o Node.js)

Para executar com Docker:

- **Docker** e **Docker Compose** (ou apenas o Docker, para a imagem sozinha)

---

## Instalação

```bash
# 1. Entre na pasta do projeto
cd PetHouse

# 2. Instale as dependências
npm install

# 3. Crie o banco e insira os dados de exemplo
npm run db:reset
```

O `npm install` baixa as dependências listadas em `package.json`. O `sqlite3` tem um binário pré-compilado para as plataformas mais comuns. Se ele não encontrar binário para o seu sistema, o npm compila a partir do código-fonte, o que exige `python3`, `make` e `g++`.

---

## Banco de dados: migrations e seeds

O banco é um arquivo SQLite, por padrão em `database/pethouse.db`.

**Migrations** são scripts SQL em `database/migrations/`, executados em ordem (`001_`, `002_`, ...). Cada arquivo roda uma única vez, e o nome dele fica registrado na tabela `migrations`. Rodar de novo não aplica nada duplicado.

**Seeds** são dados de exemplo em `database/seeds/`. Eles só são inseridos quando a tabela `animais` está vazia, para não duplicar registros.

| Comando | O que faz |
|---|---|
| `npm run db:migrate` | Aplica as migrations pendentes |
| `npm run db:seed` | Insere os dados de exemplo, se a tabela estiver vazia |
| `npm run db:reset` | **Apaga o banco** e refaz tudo do zero (migrations + seed) |
| `npm run db:backup` | Cria uma cópia do banco na pasta `backups/` |
| `npm run user:create -- <email> <senha> <nome> [admin\|funcionario]` | Cria um usuário para o login |

Use `db:reset` para começar do zero. Ele apaga todos os dados do arquivo atual, inclusive os usuários.

---

## Login e usuários

Todas as páginas exigem login. Não há tela de cadastro público: os usuários são criados pela linha de comando.

| Papel | Pode |
|---|---|
| `admin` | Tudo, inclusive excluir animais |
| `funcionario` | Consultar, cadastrar e editar animais. Não vê o botão Excluir e recebe 403 se tentar excluir |

Criar um usuário (local):

```bash
npm run user:create -- maria "senha-maria" "Maria Silva" admin
npm run user:create -- equipe "outra-senha" "Equipe" funcionario maria@creche.com.br
```

O primeiro argumento é o **usuário** para entrar (3 a 30 letras, números, ponto, hífen ou sublinhado). O e-mail é opcional e, se informado, também serve para entrar. A senha precisa ter pelo menos 4 caracteres e é guardada como hash (bcrypt). Nunca fica em texto puro no banco.

O login usa o cookie `pethouse.sid` (httpOnly). A sessão dura 8 horas e fica na memória do servidor: ao reiniciar o servidor, todos precisam entrar de novo. Defina `SESSION_SECRET` para que o segredo seja fixo (veja [Variáveis de ambiente](#variáveis-de-ambiente)).

---

## Backup do banco

```bash
npm run db:backup
```

O comando cria `backups/pethouse-<data-e-hora>.db`, usando `VACUUM INTO`, que gera uma cópia consistente mesmo com o servidor no ar. São mantidos os **14 backups mais recentes**; os mais antigos são apagados automaticamente.

Para backup diário automático, use o cron do sistema. Exemplo, todo dia às 3h, com Docker:

```cron
0 3 * * * cd /caminho/para/PetHouse && docker compose exec -T pethouse node database/cli.js backup
```

No Docker, os backups ficam no volume `pethouse-backups` (`/app/backups` dentro do contêiner). Para copiar um backup para o computador:

```bash
docker compose cp pethouse:/app/backups ./backups-copia
```

> Guarde os backups em outro lugar além da mesma máquina. Um backup na mesma máquina não protege contra perda do equipamento.

O servidor aplica as migrations pendentes sempre que inicia. Os dados de exemplo não são inseridos automaticamente pelo servidor.

---

## Como iniciar o servidor

```bash
npm start
```

Depois, acesse **http://localhost:3000** no navegador.

Para usar outra porta:

```bash
PORT=8080 npm start
```

---

## Testes

```bash
npm test
```

O comando roda três suítes, em sequência:

| Suíte | Arquivo | O que cobre |
|---|---|---|
| Banco de dados | `database/test.js` | Migrations, seeds, consultas, buscas, paginação, inserção, atualização, exclusão e restrições |
| Validação | `test/validacao.js` | Regras de nome, tutor, telefone, idade, porte, peso e espécie |
| Ponta a ponta | `test/e2e.js` | Sobe o servidor com um banco temporário e testa as telas e rotas pelo HTTP |

Os testes não alteram o banco real: a suíte de ponta a ponta usa um arquivo temporário, que é apagado ao final.

---

## Docker

### Com Docker Compose (recomendado)

Antes de subir, crie o arquivo `.env` a partir do modelo e defina o segredo da sessão:

```bash
cp .env.example .env
# edite .env e troque SESSION_SECRET por um valor longo e aleatório
```

O Compose se recusa a iniciar sem `SESSION_SECRET`. O `.env` não vai para o Git nem para a imagem.

```bash
docker compose up -d --build
```

Acesse **http://localhost:3000**.

Na primeira execução, o contêiner aplica as migrations e insere os dados de exemplo. Nas execuções seguintes, ele só aplica migrations pendentes e mantém os dados existentes, graças ao volume `pethouse-data`.

**Crie o primeiro administrador** (uma vez, depois que o contêiner estiver no ar):

```bash
docker compose exec pethouse node database/cli.js criar-usuario maria "senha-forte" "Maria Silva" admin
```

Comandos úteis:

```bash
docker compose logs -f                                # acompanhar os logs
docker compose exec pethouse node database/cli.js backup   # backup manual
docker compose down              # parar o contêiner (os dados ficam no volume)
docker compose down -v           # parar e APAGAR os dados e os backups dos volumes
```

### Só com Docker

```bash
docker build -t pethouse .
docker run -d -p 3000:3000 \
  -e SESSION_SECRET="troque-por-um-valor-longo" \
  -v pethouse-data:/app/data -v pethouse-backups:/app/backups \
  --name pethouse pethouse
```

### O que a imagem faz

- Usa `node:22-trixie-slim` e instala só as dependências de produção (`npm ci --omit=dev`).
- Roda com o usuário não-root `node`.
- Guarda o banco em `/app/data/pethouse.db` e os backups em `/app/backups`, ambos em volumes.

---

## Rotas

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/login` | Tela de login |
| `POST` | `/login` | Entra no sistema (401 com senha errada) |
| `POST` | `/logout` | Encerra a sessão |
| `GET` | `/` | Página inicial: resumo, lista, busca e paginação (`?q=`, `?campo=todos\|nome\|tutor`, `?pagina=`) |
| `GET` | `/sobre` | Página Sobre |
| `GET` | `/animais` | Redireciona para `/` |
| `GET` | `/animais/novo` | Formulário de cadastro |
| `POST` | `/animais` | Cadastra um animal |
| `GET` | `/animais/:id` | Visualização dos dados |
| `GET` | `/animais/:id/editar` | Formulário de edição |
| `POST` | `/animais/:id/editar` | Salva a edição |
| `GET` | `/animais/:id/excluir` | Tela de confirmação da exclusão |
| `POST` | `/animais/:id/excluir` | Exclui o animal (**somente administrador**) |

Quando a requisição vem do HTMX (busca e paginação), a rota `/` responde só com a tabela, sem a página inteira.

---

## Estrutura do projeto

```
PetHouse/
├── server.js                  # Ponto de entrada: Express, Handlebars, rotas e tratamento de erros
├── package.json
├── Dockerfile                 # Imagem de produção
├── docker-compose.yml         # Execução com volume para o banco
├── .dockerignore / .gitignore
│
├── controllers/               # Regras de negócio e validação
│   ├── animalController.js    # Cadastro, visualização, edição e exclusão
│   └── homeController.js      # Página inicial: resumo, busca e paginação
│
├── models/
│   └── Animal.js              # Consultas SQL da tabela de animais
│
├── routes/
│   ├── index.js               # Rota da página inicial
│   └── animais.js             # Rotas de /animais
│
├── views/                     # Templates Handlebars
│   ├── layouts/main.handlebars        # Layout: sidebar, topbar e avisos
│   ├── partials/                      # Trechos reutilizáveis
│   │   ├── sidebar.handlebars         # Menu lateral
│   │   ├── tabela-animais.handlebars  # Cartões (celular) e tabela (computador)
│   │   └── paw.handlebars             # Ícone da patinha
│   ├── dashboard.handlebars           # Página inicial
│   ├── animais/
│   │   ├── detalhe.handlebars
│   │   ├── form.handlebars            # Cadastro e edição
│   │   └── excluir.handlebars
│   ├── erro.handlebars                # Erros inesperados
│   └── not-found.handlebars           # Página 404
│
├── database/
│   ├── config.js              # Caminhos e arquivo do banco
│   ├── index.js               # Conexão SQLite, migrations, seeds e backup
│   ├── cli.js                 # Comandos migrate, seed, reset, backup e criar-usuario
│   ├── test.js                # Testes do banco
│   ├── migrations/            # Scripts de criação de tabelas (SQL)
│   │   ├── 001_create_animais.sql
│   │   └── 002_create_usuarios.sql
│   ├── seeds/                 # Dados de exemplo (SQL)
│   │   └── 001_animais.sql
│   └── pethouse.db            # Banco (criado ao executar, fora do Git)
│
├── public/                    # Arquivos servidos diretamente
│   ├── css/style.css          # Estilos do PetHouse
│   ├── js/app.js              # Script global (avisos automáticos)
│   └── img/                   # Logo, ilustrações e fotos de exemplo
│
└── test/
    ├── validacao.js           # Testes de validação
    └── e2e.js                 # Testes ponta a ponta
```

As bibliotecas de front-end (Bootstrap, Bootstrap Icons, HTMX e Inter) ficam em `node_modules/` e são servidas em `/vendor/...`.

---

## Variáveis de ambiente

| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `3000` | Porta do servidor HTTP |
| `DB_FILE` | `database/pethouse.db` | Caminho do arquivo SQLite |
| `SESSION_SECRET` | aleatório a cada início | Segredo que assina os cookies de sessão. **Defina sempre em produção** (no Docker é obrigatório) |
| `SESSION_SECURE` | `false` | Use `true` somente atrás de HTTPS, para o cookie só trafegar em conexão segura |
| `BACKUP_DIR` | `backups/` | Pasta onde o `db:backup` grava as cópias |
| `NODE_ENV` | — | Use `production` para cache de templates (já definido na imagem Docker) |

Use o arquivo `.env` (modelo em `.env.example`) para guardar esses valores. O `.env` é ignorado pelo Git.

---

## Observações

- **Vulnerabilidade conhecida:** `npm audit` aponta 1 vulnerabilidade de severidade alta no pacote `tar`, usado na instalação do `sqlite3`. Ela afeta o processo de instalação, não a execução da aplicação. Corrigi-la pode exigir trocar a versão do `sqlite3`.
- **Layout:** a interface segue o mockup de referência, com sidebar fixa no computador e menu lateral deslizante no celular.
- **Dados de exemplo:** os nomes, tutores e telefones da seed são fictícios.
