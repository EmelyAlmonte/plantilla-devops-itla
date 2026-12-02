# Manual de operaciones

## 1. Comandos del día a día

| Tarea | Comando |
|---|---|
| Levantar todo | `docker compose up -d --build` |
| Estado de servicios | `docker compose ps` |
| Logs de la app (en vivo) | `docker compose logs -f app` |
| Reiniciar la app | `docker compose restart app` |
| Actualizar a la última imagen publicada | `docker compose pull && docker compose up -d` |
| Detener (conserva datos) | `docker compose down` |
| Verificar funcionamiento | `bash scripts/smoke-test.sh` |
| Generar tráfico de ejemplo | `bash scripts/generar-trafico.sh` |

Sondeo de salud: `curl localhost:3000/health` → `{"estado":"ok","baseDeDatos":"ok"}`. Docker también marca el contenedor `healthy`/`unhealthy` (`docker compose ps`).

## 2. Monitoreo

### Métricas (`GET /metrics`, Prometheus)
| Métrica | Tipo | Significado |
|---|---|---|
| `http_requests_total{metodo,ruta,estado}` | contador | solicitudes por ruta y código HTTP |
| `app_errores_5xx_total` | contador | respuestas 5xx desde el arranque (base de la alerta) |
| `http_request_duration_seconds` | histograma | latencia (permite calcular p95) |
| `app_tareas_total` | gauge | tareas guardadas |
| `app_uptime_seconds` | gauge | tiempo activo |

Dashboard: Grafana → http://localhost:3001 → *Tareas DevOps — Monitoreo* (estado, errores 5xx, tareas, solicitudes/s, latencia p95, alertas activas y logs).

### Logs centralizados
La app escribe **una línea JSON por evento** en stdout, por ejemplo:
`{"ts":"2026-12-02T13:55:35Z","nivel":"warn","evento":"http","metodo":"GET","ruta":"/api/tareas/9999","estado":404,"ms":1}`

Grafana Alloy recoge los logs de los contenedores con la etiqueta `logging=alloy`, los envía a **Loki** y Grafana los muestra. Consultas útiles en *Explore → Loki*:

| Objetivo | Consulta LogQL |
|---|---|
| Todos los logs de la app | `{servicio="app"}` |
| Solo errores | `{servicio="app", nivel="error"}` |
| Excepciones con mensaje | `{servicio="app"} \| json \| evento="excepcion"` |
| Respuestas 5xx | `{servicio="app"} \| json \| estado >= 500` |

### Alertas (`monitoring/alerts.yml`)
| Alerta | Condición | Severidad | Qué hacer |
|---|---|---|---|
| **AppCaida** | Prometheus no puede leer la app por 30 s | crítica | ver sección 3.1 |
| **ErroresDelServidor** | hay al menos un 5xx en los últimos 5 minutos (se mantiene en *Firing* unos 5 min) | alta | ver sección 3.2 |
| **LatenciaAlta** | p95 > 500 ms durante 2 min | media | ver sección 3.3 |

Se consultan en http://localhost:9090/alerts (estados *Inactive → Pending → Firing*) y en el panel "Alertas activas" de Grafana.

**Probar las alertas:** `bash scripts/generar-trafico.sh http://localhost:3000 --errores` dispara *ErroresDelServidor* en ~20 s. `docker compose stop app` dispara *AppCaida* en ~40 s.

## 3. Respuesta a incidentes

### 3.1 AppCaida
1. `docker compose ps` — ¿el contenedor `app` está `Exited` o `unhealthy`?
2. `docker compose logs --tail 100 app` — buscar la causa (puerto, permisos del volumen, base de datos corrupta).
3. `docker compose restart app`; si persiste, `docker compose up -d --build app`.
4. Confirmar con `bash scripts/smoke-test.sh`.

### 3.2 ErroresDelServidor
1. En Grafana → Explore → Loki: `{servicio="app", nivel="error"}` para ver `mensaje` y `ruta`.
2. Si comenzó tras un despliegue: volver a la imagen anterior (sección 4).
3. Corregir el código, abrir PR y dejar que el pipeline publique la versión corregida.

### 3.3 LatenciaAlta
Revisar el panel de latencia por ruta y el tamaño de `./data/tareas.db`; revisar uso de CPU del contenedor (`docker stats`).

## 4. Rollback (volver a una versión anterior)
Cada commit en `main` genera una imagen etiquetada `sha-<commit>`. Para volver atrás, en `docker-compose.yml` usa `image: ghcr.io/EmelyAlmonte/plantilla-devops-itla:sha-XXXXXXX` y ejecuta `docker compose up -d`. (Alternativa: `git revert <commit>` y push; el pipeline publica una nueva imagen.)

## 5. Respaldo y restauración de datos
La base es el archivo `/app/data/tareas.db` en el volumen `app-data`.

```bash
# Respaldo (copia consistente usando SQLite dentro del contenedor)
docker compose exec app node -e "require('better-sqlite3')('/app/data/tareas.db').backup('/app/data/respaldo.db').then(()=>console.log('ok'))"
docker compose cp app:/app/data/respaldo.db ./respaldo.db

# Restauración (con la app detenida; borra los archivos -wal/-shm viejos antes de reemplazar la base)
docker compose stop app
docker compose run --rm --no-deps -v "$PWD:/respaldo" app sh -c "rm -f /app/data/tareas.db-wal /app/data/tareas.db-shm && cp /respaldo/respaldo.db /app/data/tareas.db"
docker compose start app
```

## 6. Seguridad operativa
- `ENABLE_DEBUG` debe ser `false` (o no estar definida) fuera de demos: expone `/debug/error`.
- Cambiar la clave de Grafana (`GF_SECURITY_ADMIN_PASSWORD`) si se expone fuera de localhost.
- Revisar los PRs semanales de Dependabot y las alertas de CodeQL (pestaña *Security*).
