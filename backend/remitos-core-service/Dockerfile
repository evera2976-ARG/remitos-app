# ── Etapa 1: compilar ──
FROM node:22-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npx prisma generate && npm run build

# ── Etapa 2: ejecutar ──
FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production
# Se copia node_modules completo: hace falta la CLI de Prisma (migraciones) y ts-node (seed).
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package*.json tsconfig.json ./
COPY prisma ./prisma
EXPOSE 5002
# Al arrancar: aplica migraciones y restricciones (repetibles) y levanta la API.
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db execute --file prisma/checks.sql --schema prisma/schema.prisma && node dist/main"]
