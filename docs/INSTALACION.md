# Guía de instalación

## Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Git | cualquiera reciente | control de versiones |
| Node.js | 22 o superior | ejecutar y probar sin Docker |
| Docker Desktop | con Compose v2 | contenedor y monitoreo (`docker compose`) |
| Cuenta de GitHub | gratuita | repositorio **público**, Actions, Pages, ghcr.io |

## 1. Obtener el código y ejecutar localmente

```bash
git clone https://github.com/EmelyAlmonte/plantilla-devops-itla.git && cd plantilla-devops-itla
npm ci            # instala dependencias exactas del package-lock.json
npm run lint      # análisis estático
npm test          # unitarias + integración + cobertura
npm start         # http://localhost:3000 (crea ./data/tareas.db)
```

## 2. Ejecutar con Docker (app + monitoreo)

```bash
docker compose up -d --build
docker compose ps                  # todos los servicios "running"
bash scripts/smoke-test.sh         # en Windows usa Git Bash o WSL
```

| Servicio | URL |
|---|---|
| Aplicación | http://localhost:3000 |
| Grafana (usuario `admin`, clave `admin`) | http://localhost:3001 |
| Prometheus / alertas | http://localhost:9090 · http://localhost:9090/alerts |

Solo la imagen de la app, sin monitoreo:
```bash
docker build -t tareas-devops .
docker run -d -p 3000:3000 -v tareas-data:/app/data tareas-devops
```

Para apagar: `docker compose down` (conserva los datos) o `docker compose down -v` (los borra).

## 3. Publicar en GitHub y activar el pipeline

1. Crea un repositorio **público** vacío en GitHub.
2. Sube el proyecto:
   ```bash
   git init && git add . && git commit -m "Proyecto final DevOps"
   git branch -M main
   git remote add origin https://github.com/EmelyAlmonte/plantilla-devops-itla.git
   git push -u origin main
   ```
3. **Settings → Pages → Source: GitHub Actions.**
4. Pestaña **Actions**: verás *CI/CD* y *CodeQL*. Al terminar en verde:
   - la imagen aparece en el repositorio, sección **Packages** (`ghcr.io/EmelyAlmonte/plantilla-devops-itla`);
   - la página queda publicada (URL en el job *Despliegue a GitHub Pages*).
5. Para que cualquiera pueda hacer `docker pull`: **Packages → tu paquete → Package settings → Change visibility → Public**.

Usar la imagen publicada: en `docker-compose.yml`, reemplaza `build: .` por `image: ghcr.io/EmelyAlmonte/plantilla-devops-itla:latest` (usuario y repositorio en minúsculas).

## 4. Flujo de trabajo recomendado para el grupo

1. Cada integrante trabaja en una rama (`git switch -c feature/nombre`).
2. Abre un Pull Request hacia `main`: el pipeline corre y bloquea el merge si falla (activar en **Settings → Branches → Branch protection**, exigir los checks *Análisis estático y seguridad*, *Pruebas (Node 22)* y *Pruebas (Node 24)*).
3. Tras el merge a `main` se publican la imagen y la página automáticamente.

## Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| `EADDRINUSE` al iniciar | El puerto 3000 está ocupado: `PORT=3100 npm start` o cierra el otro proceso |
| Falla `npm ci` | Falta `package-lock.json` en el commit, o Node < 22 |
| Falla la coverage en CI | La cobertura bajó del umbral de `package.json`; añade pruebas |
| `denied` al hacer push a ghcr.io | Repositorio sin permiso de escritura de paquetes: **Settings → Actions → General → Workflow permissions → Read and write** |
| Grafana sin logs | Alloy necesita acceso a `/var/run/docker.sock` (Docker Desktop lo provee); revisa `docker compose logs alloy` |
