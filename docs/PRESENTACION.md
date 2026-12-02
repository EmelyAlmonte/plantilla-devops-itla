# Guion de presentación (≈ 12 minutos + preguntas)

## Estructura sugerida de las diapositivas

| # | Diapositiva | Contenido | Quién / tiempo |
|---|---|---|---|
| 1 | Portada | Nombre del proyecto, integrantes, repositorio | 0:30 |
| 2 | Problema y solución | App de tareas como vehículo para demostrar DevOps | 1:00 |
| 3 | Arquitectura | Diagrama del README (app, pipeline, monitoreo) | 1:30 |
| 4 | El pipeline | `calidad → pruebas → imagen → deploy` y qué falla en cada etapa | 2:00 |
| 5 | **Demo en vivo** | Ver guion abajo | 4:00 |
| 6 | Monitoreo y alertas | Dashboard Grafana, métricas, logs, alerta disparada | (dentro de la demo) |
| 7 | Desafíos y soluciones | Tabla de abajo + los propios del grupo | 1:30 |
| 8 | Lecciones aprendidas y mejoras futuras | Ver abajo | 1:30 |
| 9 | Preguntas | — | — |

## Guion de la demo (ensayar con cronómetro)

**Antes de empezar:** `docker compose up -d --build`, abrir en pestañas: la app (3000), Grafana (3001), Prometheus `/alerts` (9090), GitHub Actions y Packages. Tener lista una rama `demo-rojo` con una prueba rota.

1. **Aplicación (45 s):** crear dos tareas, completar una, eliminar otra. Reiniciar con `docker compose restart app` y recargar: *los datos persisten* (SQLite en volumen).
2. **Pipeline verde (45 s):** mostrar la última ejecución en Actions con todas las etapas, la imagen en *Packages* y la página en Pages.
3. **Pipeline rojo → verde (1 min):** abrir el PR de `demo-rojo` donde la etapa *pruebas* falla y bloquea *imagen* y *deploy*; mostrar la prueba fallida en el log; luego el commit que lo corrige y el pipeline en verde.
4. **Monitoreo (1 min 30 s):** ejecutar `bash scripts/generar-trafico.sh http://localhost:3000 --errores`; en Grafana mostrar las solicitudes/s y los logs entrando; en Prometheus mostrar **ErroresDelServidor** pasando a *Firing*; en Loki filtrar `{servicio="app", nivel="error"}` y encontrar el mensaje.

**Plan B si falla algo en vivo:** tener capturas de pantalla/video corto de cada paso y la URL de una ejecución exitosa de Actions.

## Explicación del pipeline (puntos clave para decir)

- **Integración continua:** cada cambio se valida automáticamente; nadie integra código sin pasar lint, pruebas y auditoría.
- **Pirámide de pruebas:** muchas unitarias rápidas, pruebas de integración con servidor y base de datos reales, y una prueba de humo sobre la imagen Docker final.
- **Entrega continua:** de cada commit en `main` sale un artefacto inmutable (`ghcr.io/...:sha-xxxx`), lo que permite rollback inmediato.
- **Shift-left de seguridad:** ESLint, CodeQL, `npm audit` y Dependabot detectan problemas antes de producción.
- **Observabilidad:** logs estructurados (JSON), métricas (Prometheus) y alertas (reglas) — se puede responder "¿qué pasó?" sin entrar al servidor.

## Desafíos técnicos y cómo se resolvieron

| Desafío | Solución |
|---|---|
| Pasar de datos en memoria a persistencia | Capa `db.js` con SQLite (`better-sqlite3`), ruta configurable con `DB_PATH`, `':memory:'` en pruebas y volumen Docker en producción |
| Dependencia nativa (`better-sqlite3`) en la imagen Docker | Imagen base `node:22-slim` (glibc, con binarios precompilados de better-sqlite3; para Node 20 no existen y obligaría a compilar con Python y g++) en lugar de Alpine; build multi-etapa con `npm ci --omit=dev` |
| `HEALTHCHECK` sin `curl`/`wget` en la imagen slim | El healthcheck usa el propio Node (`fetch`) |
| Probar que *de verdad* persiste | Prueba de integración que reinicia el servidor sobre el mismo archivo `.db` |
| Poder demostrar las alertas sin romper la app | Ruta `/debug/error` solo activa con `ENABLE_DEBUG=true` y script `generar-trafico.sh` |
| Evitar alta cardinalidad en métricas | La etiqueta `ruta` usa la plantilla (`/api/tareas/:id`), no la URL real |
| Promtail está descontinuado | Se usó **Grafana Alloy**, su sucesor oficial, para enviar logs a Loki |
| Pipeline reproducible | `package-lock.json` versionado y `npm ci` |

> **Agreguen aquí 2 o 3 desafíos reales que vivió su grupo** (conflictos de merge, permisos de ghcr.io, el primer pipeline en rojo, etc.). Los evaluadores valoran la experiencia propia más que una lista genérica.

## Lecciones aprendidas (base para personalizar)

1. Automatizar desde el primer día es más barato que hacerlo al final: el pipeline detectó errores que habríamos descubierto en la demo.
2. Un pipeline lento o frágil se ignora: mantener etapas rápidas y deterministas.
3. Lo que no se mide no se puede operar: el monitoreo se diseña junto con la app, no después.
4. La documentación es parte del producto: el manual de operaciones nos obligó a pensar en fallos reales (caída, errores, rollback).
5. Las ramas + PR con checks obligatorios cambian la forma de trabajar en equipo.

**Mejoras futuras:** despliegue automático por SSH a un servidor, Alertmanager con notificación (correo/Telegram/Slack), autenticación de usuarios, pruebas end-to-end con Playwright, escaneo de la imagen con Trivy, infraestructura como código.

## Preguntas probables y respuestas cortas

| Pregunta | Respuesta |
|---|---|
| ¿Diferencia entre CI y CD? | CI valida cada cambio (lint, pruebas, build). CD entrega el artefacto y lo despliega automáticamente; aquí publicamos imagen y página. |
| ¿Por qué SQLite y no MongoDB? | Cero configuración, un solo archivo, ideal para una app pequeña; encaja con volumen Docker. Para varias réplicas migraríamos a PostgreSQL. |
| ¿Cómo sabes que la imagen funciona antes de publicarla? | La prueba de humo ejecuta el contenedor y recorre crear/listar/borrar/métricas; si falla no se publica. |
| ¿Cómo vuelven a una versión anterior? | Cada commit tiene su imagen `sha-xxxx`; se cambia la etiqueta y `docker compose up -d`. |
| ¿Qué hace cada alerta? | AppCaida (no responde), ErroresDelServidor (5xx), LatenciaAlta (p95 > 500 ms). |
| ¿Qué falta para producción real? | HTTPS, autenticación, Alertmanager con notificaciones, respaldos automáticos y despliegue a servidor. |

## Checklist contra la rúbrica

- [ ] **Funcionalidad (30 %)**: pipeline verde en `main`, app funcionando en Docker, todas las pruebas pasan.
- [ ] **Implementación (30 %)**: ramas/PR, commits con mensajes claros de **todos** los integrantes, ESLint, cobertura, imagen sin root, sin secretos en el repo.
- [ ] **Documentación (20 %)**: README con integrantes y URLs reales, instalación, pipeline y operaciones revisados por alguien que no los escribió.
- [ ] **Presentación (20 %)**: demo ensayada (con plan B), todos participan, respuestas preparadas.
