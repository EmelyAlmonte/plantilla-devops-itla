# ---------- Etapa 1: dependencias de producción ----------
FROM node:25-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---------- Etapa 2: imagen final, ligera y sin privilegios ----------
FROM node:25-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DB_PATH=/app/data/tareas.db
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY public ./public
RUN mkdir -p /app/data && chown -R node:node /app/data
VOLUME /app/data
USER node
EXPOSE 3000
# La imagen slim no trae curl/wget: el healthcheck usa el propio Node.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
