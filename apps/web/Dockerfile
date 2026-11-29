# syntax=docker/dockerfile:1
# Build từ GỐC repo:  docker build -f apps/web/Dockerfile -t jobnph-web .
# Image cuối = Nginx: phục vụ file React đã build + reverse proxy tới API + HTTPS.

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
# DOMAIN: tên miền (bắt buộc khi chạy). API_UPSTREAM: địa chỉ API trong mạng nội bộ compose.
ENV DOMAIN=localhost \
    API_UPSTREAM=api:3000
# Không đặt vào /etc/nginx/templates vì Nginx sẽ tự render MỌI file ở đó; ta tự chọn 1 trong 2.
COPY infra/nginx/templates/ /etc/nginx/jobnph-templates/
COPY infra/nginx/snippets/ /etc/nginx/snippets/
COPY --chmod=755 infra/nginx/docker-entrypoint.d/40-jobnph.sh /docker-entrypoint.d/40-jobnph.sh
RUN rm -f /etc/nginx/conf.d/default.conf && mkdir -p /var/www/certbot
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80 443
