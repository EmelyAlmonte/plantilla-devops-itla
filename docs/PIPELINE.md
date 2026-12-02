# Documentación del pipeline

Archivo: `.github/workflows/ci.yml`. Se ejecuta en cada **push** y **pull request** hacia `main`. Si una etapa falla, las siguientes no se ejecutan y el commit queda en rojo.

```
calidad ─┐
         ├─► imagen ─► deploy-pages     (solo push a main)
pruebas ─┘
```

| Etapa (job) | Qué hace | Falla cuando… |
|---|---|---|
| **calidad** | `npm ci`, **ESLint** (`npm run lint`), `npm audit --omit=dev --audit-level=high` | hay errores de estilo/código o dependencias con vulnerabilidades altas |
| **pruebas** (Node 22 y 24) | pruebas **unitarias**, de **integración** y cobertura con umbral (85 % líneas/funciones, 75 % ramas) | una prueba falla o la cobertura baja del umbral |
| **imagen** | construye la imagen, la **ejecuta y corre `scripts/smoke-test.sh`** (despliegue de prueba), y solo en `main` la publica en **ghcr.io** con etiquetas `latest` y `sha-<commit>` | el contenedor no arranca o la prueba de humo falla |
| **deploy-pages** | publica `public/` en **GitHub Pages** | solo corre en `main`, después de todo lo anterior |

Workflows adicionales:

- **CodeQL** (`codeql.yml`): análisis estático de seguridad en cada push/PR y semanalmente.
- **Dependabot** (`dependabot.yml`): PRs semanales para actualizar npm, Docker y Actions.

## Pruebas

| Tipo | Ubicación | Qué cubre |
|---|---|---|
| Unitarias | `tests/unit/` | rutas con SQLite en memoria, validaciones, repositorio, métricas, logger, errores 4xx/5xx |
| Integración | `tests/integration/` | servidor HTTP real + SQLite en archivo: flujo CRUD, **persistencia tras reiniciar**, `/health`, `/metrics`, frontend |
| Humo (en el contenedor) | `scripts/smoke-test.sh` | la imagen Docker construida responde y opera de extremo a extremo |

Ejecución local: `npm run test:unit`, `npm run test:integration`, `npm test` (todas + cobertura en `coverage/`).

## Despliegue

El despliegue automatizado tiene dos destinos gratuitos:

1. **Imagen versionada en ghcr.io**: cada merge a `main` produce un artefacto listo para ejecutar en cualquier servidor con `docker run` / `docker compose`.
2. **Frontend en GitHub Pages**: versión estática de la interfaz.

> Un servidor propio (VPS, Raspberry Pi…) puede desplegar la imagen con `docker compose pull && docker compose up -d`. Añadir un job SSH que lo haga automáticamente es una extensión opcional; requiere un servidor y secretos (`DEPLOY_HOST`, `DEPLOY_KEY`) que están fuera del alcance gratuito del curso.

## Cómo demostrar "rojo → verde"

1. Rama nueva: en `tests/unit/app.test.js` cambia un valor esperado (p. ej. `toBe(201)` por `toBe(200)`).
2. Haz push y abre un PR: la etapa **pruebas** queda en rojo y bloquea *imagen* y *deploy*.
3. Revierte el cambio, haz push: todo en verde. Mostrar ambas ejecuciones en la pestaña **Actions**.

## Seguridad y buenas prácticas aplicadas

- Permisos mínimos por job (`contents: read`; `packages: write` y `pages: write` solo donde se necesitan).
- `npm ci` + `package-lock.json` versionado: instalaciones reproducibles.
- Imagen multi-etapa, sin dependencias de desarrollo, ejecutada como usuario `node` (no root).
- Sin secretos en el repositorio: la publicación usa el `GITHUB_TOKEN` automático.
- `concurrency` cancela ejecuciones obsoletas de la misma rama.
