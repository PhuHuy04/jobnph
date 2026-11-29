# syntax=docker/dockerfile:1
# Build từ GỐC repo (npm workspaces: lockfile nằm ở gốc):
#   docker build -f apps/api/Dockerfile -t jobnph-api .

# ---- 1. build: cài đủ dependency (kể cả dev) rồi biên dịch TypeScript → dist ----
FROM node:22-alpine AS build
# Công cụ biên dịch phòng khi bcrypt không có bản dựng sẵn cho máy này.
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN npm ci -w apps/api --include-workspace-root=false
COPY apps/api apps/api
RUN npm run build -w apps/api

# ---- 2. deps: chỉ dependency chạy thật (không có vitest, typescript...) ----
FROM node:22-alpine AS deps
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN npm ci -w apps/api --include-workspace-root=false --omit=dev && npm cache clean --force

# ---- 3. runtime: image cuối cùng, nhỏ, chạy bằng user thường (không phải root) ----
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    UPLOAD_DIR=/data/uploads
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=deps --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=node:node /app/apps/api/dist ./apps/api/dist
RUN mkdir -p /data/uploads && chown -R node:node /data
USER node
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/v1/health | grep -q '"status":"ok"' || exit 1
CMD ["node", "dist/main.js"]
