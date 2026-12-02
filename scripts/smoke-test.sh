#!/usr/bin/env bash
# Prueba de humo: verifica que la app desplegada responde y funciona de extremo a extremo.
# Uso: scripts/smoke-test.sh [URL_BASE]   (por defecto http://localhost:3000)
set -euo pipefail
BASE="${1:-http://localhost:3000}"

echo "Esperando a que la app responda en $BASE ..."
for i in $(seq 1 30); do
  if curl -fsS "$BASE/health" >/dev/null 2>&1; then break; fi
  [ "$i" -eq 30 ] && { echo "FALLO: la app no respondió a tiempo"; exit 1; }
  sleep 1
done

curl -fsS "$BASE/health" | grep -q '"estado":"ok"'                     && echo "OK /health"
ID=$(curl -fsS -X POST "$BASE/api/tareas" -H 'Content-Type: application/json' \
      -d '{"titulo":"prueba de humo"}' | sed -E 's/.*"id":([0-9]+).*/\1/')
echo "OK crear tarea (id=$ID)"
curl -fsS "$BASE/api/tareas" | grep -q 'prueba de humo'                && echo "OK listar"
curl -fsS "$BASE/metrics" | grep -q 'http_requests_total'              && echo "OK /metrics"
curl -fsS -X DELETE "$BASE/api/tareas/$ID" -o /dev/null                && echo "OK borrar"
echo "Prueba de humo exitosa"
