# ── Etapa 1: compilar Angular ──
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

# ── Etapa 2: servir con nginx ──
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/remitos-web/browser /usr/share/nginx/html
EXPOSE 80
