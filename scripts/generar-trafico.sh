#!/usr/bin/env bash
# Genera tráfico normal y (opcionalmente) errores para ver métricas, logs y alertas en acción.
# Uso: scripts/generar-trafico.sh [URL_BASE] [--errores]
BASE="${1:-http://localhost:3000}"
for i in $(seq 1 30); do
  curl -s -X POST "$BASE/api/tareas" -H 'Content-Type: application/json' -d "{\"titulo\":\"Tarea $i\"}" >/dev/null
  curl -s "$BASE/api/tareas" >/dev/null
  curl -s "$BASE/api/tareas/9999" >/dev/null   # genera 404 (log nivel warn)
done
echo "Tráfico normal enviado."
if [ "${2:-}" = "--errores" ] || [ "${1:-}" = "--errores" ]; then
  for i in $(seq 1 5); do curl -s "$BASE/debug/error" >/dev/null; done
  echo "5 errores 500 provocados: la alerta ErroresDelServidor debe dispararse en ~10-20 s (http://localhost:9090/alerts)."
fi
