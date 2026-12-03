# Proyecto Final DevOps — Lista de tareas con pipeline CI/CD y monitoreo

**Electiva 1: Introducción a DevOps — ITLA 2026-C-3**
**Integrantes:** Emely Almonte (2025-1370)  
**Repositorio:** `https://github.com/EmelyAlmonte/plantilla-devops-itla` · **Página:** `https://EmelyAlmonte.github.io/plantilla-devops-itla/`

Aplicación web de gestión de tareas con un pipeline DevOps completo: control de versiones, integración continua, pruebas automatizadas, análisis estático, contenedores, publicación de imagen en `ghcr.io`, despliegue automatizado y monitoreo (logs centralizados, métricas y alertas). **Todo es gratuito**: repositorio público de GitHub, sin Azure.

## Arquitectura

```mermaid
flowchart LR
  Dev[Desarrollador] -->|git push / PR| GH[GitHub]
  GH --> CI{{GitHub Actions}}
  CI --> Q[ESLint + npm audit + CodeQL]
  CI --> T[Pruebas unitarias e integración + cobertura]
  Q & T --> D[Build Docker + prueba de humo]
  D -->|solo main| R[(ghcr.io)]
  D -->|solo main| P[GitHub Pages]
  subgraph Local["docker compose up"]
    App[App Node/Express + SQLite] -->|/metrics| Prom[Prometheus + alertas]
    App -->|logs JSON| Alloy --> Loki
    Prom & Loki --> Graf[Grafana]
  end
  R -.->|docker pull| App
```

| Capa | Tecnología |
|---|---|
| Frontend | HTML + CSS + JavaScript (`public/`) |
| Backend | Node.js 22 + Express (`src/`) |
| Base de datos | SQLite (`better-sqlite3`), archivo en volumen Docker |
| CI/CD | GitHub Actions (`.github/workflows/`) |
| Contenedor | Docker multi-etapa, usuario sin privilegios, `HEALTHCHECK` |
| Pruebas | Jest + Supertest (unitarias e integración), umbral de cobertura |
| Análisis estático | ESLint, CodeQL, `npm audit`, Dependabot |
| Monitoreo | Prometheus (métricas y alertas), Loki + Grafana Alloy (logs), Grafana (dashboard) |

## Inicio rápido

```bash
# Opción A: todo con Docker (app + monitoreo)
docker compose up -d --build
bash scripts/smoke-test.sh          # verifica que funciona
# App http://localhost:3000 · Grafana http://localhost:3001 (admin/admin) · Prometheus http://localhost:9090

# Opción B: solo la app con Node.js 22+
npm ci && npm test && npm start
```

## API

| Método y ruta | Descripción |
|---|---|
| `GET /health` | Salud de la app y de la base de datos (200 / 503) |
| `GET /metrics` | Métricas en formato Prometheus |
| `GET /metrics.json` | Resumen en JSON (solicitudes, errores, tareas) |
| `GET /api/tareas` · `GET /api/tareas/:id` | Listar / obtener |
| `POST /api/tareas` | Crear (`{"titulo": "..."}`, máx. 120 caracteres) |
| `PATCH /api/tareas/:id` | Alternar completada |
| `DELETE /api/tareas/:id` | Eliminar (204) |
| `GET /debug/error` | Solo con `ENABLE_DEBUG=true`: provoca un 500 para probar alertas |

Variables de entorno: `PORT` (3000), `DB_PATH` (`./data/tareas.db`), `LOG_LEVEL` (`info`), `ENABLE_DEBUG` (`false`).

## Estructura

```
src/            app.js (rutas), db.js (SQLite), metrics.js, logger.js, server.js
public/         frontend estático (se publica también en GitHub Pages)
tests/unit/     pruebas unitarias        tests/integration/  pruebas de integración
monitoring/     Prometheus, alertas, Loki, Alloy, Grafana (provisioning + dashboard)
scripts/        smoke-test.sh, generar-trafico.sh
docs/           INSTALACION.md, PIPELINE.md, OPERACIONES.md, PRESENTACION.md
```

## Documentación

- [Guía de instalación](docs/INSTALACION.md)
- [Documentación del pipeline](docs/PIPELINE.md)
- [Manual de operaciones](docs/OPERACIONES.md)
- [Guion de presentación, lecciones aprendidas y desafíos](docs/PRESENTACION.md)

Flujo de trabajo: todo cambio entra a main mediante Pull Request con las comprobaciones en verde.
