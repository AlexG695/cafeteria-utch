SHELL := /usr/bin/env bash
.DEFAULT_GOAL := up

COMPOSE ?= $(shell \
	if [ -S /var/run/docker.sock ] && ! docker --version 2>&1 | grep -qi podman; then \
		echo "docker compose"; \
	elif command -v podman-compose >/dev/null 2>&1; then \
		echo "podman-compose"; \
	elif command -v podman >/dev/null 2>&1; then \
		echo "podman compose"; \
	else \
		echo "docker compose"; \
	fi)

.PHONY: up dev db reset-db back front down stop test status help

help:
	@echo "Cafeteria UTCH (SIGSU) - Comandos disponibles:"
	@echo "  make          Levanta PostgreSQL (:5432), Backend (:8080) y Frontend (:4200)"
	@echo "  make up       Alias de make"
	@echo "  make dev      Alias de make"
	@echo "  make db       Levanta solo PostgreSQL y espera a que este listo"
	@echo "  make reset-db Recrea la BD desde cero (borra el volumen y vuelve a sembrar)"
	@echo "  make back     Inicia solo el backend Spring Boot (:8080)"
	@echo "  make front    Inicia solo el frontend Angular PWA (:4200)"
	@echo "  make down     Detiene PostgreSQL y limpia procesos locales si siguen activos"
	@echo "  make test     Ejecuta pruebas backend (mvn test) y build frontend (ng build)"
	@echo "  make status   Muestra estado del contenedor y puertos 5432, 8080 y 4200"

db:
	@echo "[DB] Levantando PostgreSQL con '$(COMPOSE)'..."
	$(COMPOSE) up -d
	@echo "[DB] Esperando a que PostgreSQL responda en localhost:5432..."
	@ready=0; \
	for i in $$(seq 1 30); do \
		if (exec 3<>/dev/tcp/127.0.0.1/5432) 2>/dev/null; then \
			exec 3>&-; exec 3<&-; \
			ready=1; \
			break; \
		fi; \
		sleep 1; \
	done; \
	if [ "$$ready" -ne 1 ]; then \
		echo "[DB] Error: PostgreSQL no respondio a tiempo en localhost:5432."; \
		exit 1; \
	fi
	@echo "[DB] PostgreSQL listo en localhost:5432."

reset-db:
	@echo "[DB] Eliminando contenedor y volumen de PostgreSQL..."
	$(COMPOSE) down -v
	@$(MAKE) db

back:
	@echo "[BACK] Iniciando Spring Boot en http://localhost:8080..."
	mvn spring-boot:run

front:
	@[ -d frontend/node_modules ] || (echo "[FRONT] Instalando dependencias..." && npm --prefix frontend install)
	@echo "[FRONT] Iniciando Angular PWA en http://localhost:4200..."
	CI=1 npm --prefix frontend start

dev: up

up: db
	@[ -d frontend/node_modules ] || (echo "[FRONT] Instalando dependencias..." && npm --prefix frontend install)
	@echo "[SIGSU] Levantando Backend (:8080) y Frontend (:4200). Pulsa Ctrl+C para detener ambos."
	@set -e; \
	cleanup() { \
		trap - INT TERM EXIT; \
		echo ""; \
		echo "[SIGSU] Deteniendo Backend y Frontend..."; \
		[ -n "$${BACK_PID:-}" ] && pkill -P "$$BACK_PID" 2>/dev/null || true; \
		[ -n "$${FRONT_PID:-}" ] && pkill -P "$$FRONT_PID" 2>/dev/null || true; \
		[ -n "$${BACK_PID:-}" ] && kill "$$BACK_PID" 2>/dev/null || true; \
		[ -n "$${FRONT_PID:-}" ] && kill "$$FRONT_PID" 2>/dev/null || true; \
		pkill -f "mx.edu.utch.sigsu.SigsuApplication|spring-boot:run" 2>/dev/null || true; \
		pkill -f "ng serve" 2>/dev/null || true; \
		wait 2>/dev/null || true; \
	}; \
	trap cleanup INT TERM EXIT; \
	(mvn spring-boot:run 2>&1 | sed -u 's/^/[BACK]  /') & \
	BACK_PID=$$!; \
	(CI=1 npm --prefix frontend start 2>&1 | sed -u 's/^/[FRONT] /') & \
	FRONT_PID=$$!; \
	wait -n "$$BACK_PID" "$$FRONT_PID"

down: stop

stop:
	@echo "[SIGSU] Deteniendo procesos locales y PostgreSQL..."
	@pkill -f "mx.edu.utch.sigsu.SigsuApplication|spring-boot:run" 2>/dev/null || true
	@pkill -f "ng serve" 2>/dev/null || true
	$(COMPOSE) down

test:
	@echo "[TEST] Ejecutando pruebas de backend..."
	mvn test
	@echo "[TEST] Validando build de produccion del frontend..."
	[ -d frontend/node_modules ] || npm --prefix frontend install
	CI=1 npm --prefix frontend run build

status:
	@echo "=== Contenedor PostgreSQL ==="
	@$(COMPOSE) ps
	@echo ""
	@echo "=== Puertos locales (5432, 8080, 4200) ==="
	@for port in 5432 8080 4200; do \
		if (exec 3<>/dev/tcp/127.0.0.1/$$port) 2>/dev/null; then \
			exec 3>&-; exec 3<&-; \
			echo "  Puerto $$port: ACTIVO"; \
		else \
			echo "  Puerto $$port: INACTIVO"; \
		fi; \
	done
