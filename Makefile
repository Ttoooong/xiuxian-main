.PHONY: dev build up down logs ps clean init-db

dev:
	docker-compose up -d postgres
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
	docker-compose ps

clean:
	docker-compose down -v
	docker system prune -f

init-db:
	docker-compose up -d postgres
	sleep 2
	docker-compose exec postgres psql -U ${DB_USER} -d ${DB_NAME} -c "SELECT 1"

restart: down up
