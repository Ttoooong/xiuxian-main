FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine

# T2.1+T2.3：安装 mysqldump / gpg / 备份工具链（apk 层 ~30MB）
RUN apk add --no-cache mysql-client gnupg bash curl

WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
RUN npm ci --production
COPY --from=builder /app/data ./data
# 准备备份目录（与 .gitignore 匹配）
RUN mkdir -p /app/backups && chown -R node:node /app/backups

EXPOSE 3000
USER node
CMD ["node", "dist/index.js"]
