# syntax=docker/dockerfile:1
# Build từ GỐC repo:  docker build -f apps/web/Dockerfile -t jobnph-web .
# Image cuối = Nginx: phục vụ file React đã build + reverse proxy tới API.
# HTTPS do cổng vào chung của máy lo (Caddy, repo nph-server); image này chỉ nói HTTP cổng 80.

# ---- 1. build: Vite tạo file tĩnh trong apps/web/dist ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
RUN npm ci -w apps/web --include-workspace-root=false
COPY apps/web apps/web
RUN npm run build -w @jobnph/web

# ---- 2. runtime: Nginx ----
FROM nginx:1.29-alpine
# API_UPSTREAM: địa chỉ API trong mạng nội bộ compose.
ENV API_UPSTREAM=jobnph-api:3000
# Không đặt vào /etc/nginx/templates (Nginx tự render mọi file ở đó); entrypoint 40-jobnph.sh tự render.
COPY infra/nginx/templates/ /etc/nginx/jobnph-templates/
COPY infra/nginx/snippets/ /etc/nginx/snippets/
COPY --chmod=755 infra/nginx/docker-entrypoint.d/40-jobnph.sh /docker-entrypoint.d/40-jobnph.sh
RUN rm -f /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
