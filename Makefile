.PHONY: dev build up down logs ps clean init-db restart

dev:
	# 启动 MySQL 容器 myself-sql
	docker start myself-sql 2>/dev/null || true
	cd server && npm run dev

build:
	docker-compose build

up:
	docker-compose up -d

down:
	docker-compose down

logs:
	docker-compose logs -f

ps:
	docker ps

clean:
	docker-compose down -v
	docker system prune -f

init-db:
	# 确保 myself-sql MySQL 容器健康
	docker start myself-sql 2>/dev/null || true
	docker exec myself-sql mysqladmin ping -h 127.0.0.1 -u root -proot_pwd

restart: down up
