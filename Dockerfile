# Imagem de produção do PetHouse
FROM node:22-trixie-slim

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    DB_FILE=/app/data/pethouse.db \
    BACKUP_DIR=/app/backups \
    TZ=America/Sao_Paulo

# Dependências primeiro (aproveita o cache de camadas do Docker)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Código da aplicação
COPY . .

# Pastas do banco e dos backups, com dono do usuário não-root
RUN mkdir -p /app/data /app/backups && chown -R node:node /app/data /app/backups
USER node

EXPOSE 3000

# Ao iniciar: aplica as migrations, insere os dados de exemplo (só se o banco estiver vazio) e sobe o servidor
CMD ["sh", "-c", "node database/cli.js migrate && node database/cli.js seed && node server.js"]
