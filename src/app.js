// Aplicación web: API de tareas sobre SQLite + /health, /metrics y logs JSON para monitoreo.
const express = require('express');
const path = require('path');
const { crearLogger } = require('./logger');
const { crearMetricas } = require('./metrics');

const MAX_TITULO = 120;

function validarTitulo(valor) {
  const titulo = typeof valor === 'string' ? valor.trim() : '';
  if (!titulo) return { error: 'El título es obligatorio' };
  if (titulo.length > MAX_TITULO) return { error: `El título no puede superar ${MAX_TITULO} caracteres` };
  return { titulo };
}

function parsearId(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function createApp({ repo, logger = crearLogger(), debug = process.env.ENABLE_DEBUG === 'true' } = {}) {
  if (!repo) throw new Error('createApp requiere un repositorio (repo)');
  const app = express();
  const metricas = crearMetricas();

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Middleware de observabilidad: una métrica y una línea de log por solicitud.
  app.use((req, res, next) => {
    const t0 = process.hrtime.bigint();
    res.on('finish', () => {
      const segundos = Number(process.hrtime.bigint() - t0) / 1e9;
      const ruta = req.route ? req.baseUrl + req.route.path : 'no_encontrada';
      metricas.registrar(req.method, ruta, res.statusCode, segundos);
      if (ruta === '/health' || ruta === '/metrics') return; // evita ruido de los sondeos
      const nivel = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
      logger[nivel]({ evento: 'http', metodo: req.method, ruta: req.path, estado: res.statusCode, ms: Math.round(segundos * 1000) });
    });
    next();
  });

  app.get('/health', (req, res) => {
    try {
      repo.ping();
      res.json({ estado: 'ok', baseDeDatos: 'ok' });
    } catch (e) {
      logger.error({ evento: 'health', mensaje: e.message });
      res.status(503).json({ estado: 'error', baseDeDatos: 'caida' });
    }
  });

  app.get('/metrics', (req, res) => {
    res.type('text/plain; version=0.0.4').send(metricas.renderizar({ app_tareas_total: repo.contar() }));
  });

  app.get('/metrics.json', (req, res) => {
    const t = metricas.totales();
    res.json({ ...t, tareas: repo.contar(), segundosActivo: Math.round((Date.now() - metricas.inicio) / 1000) });
  });

  app.get('/api/tareas', (req, res) => res.json(repo.listar()));

  app.get('/api/tareas/:id', (req, res) => {
    const id = parsearId(req.params.id);
    const tarea = id && repo.obtener(id);
    if (!tarea) return res.status(404).json({ error: 'Tarea no encontrada' });
    res.json(tarea);
  });

  app.post('/api/tareas', (req, res) => {
    const { titulo, error } = validarTitulo(req.body && req.body.titulo);
    if (error) return res.status(400).json({ error });
    res.status(201).json(repo.crear(titulo));
  });

  app.patch('/api/tareas/:id', (req, res) => {
    const id = parsearId(req.params.id);
    const tarea = id && repo.alternar(id);
    if (!tarea) return res.status(404).json({ error: 'Tarea no encontrada' });
    res.json(tarea);
  });

  app.delete('/api/tareas/:id', (req, res) => {
    const id = parsearId(req.params.id);
    if (!id || !repo.eliminar(id)) return res.status(404).json({ error: 'Tarea no encontrada' });
    res.status(204).end();
  });

  // Ruta solo para demostrar alertas: ENABLE_DEBUG=true la activa y genera un error 500 a propósito.
  if (debug) {
    app.get('/debug/error', () => { throw new Error('Error provocado para probar las alertas'); });
  }

  // JSON mal formado -> 400; cualquier otro fallo -> 500 registrado como error.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
    logger.error({ evento: 'excepcion', mensaje: err.message, ruta: req.path });
    res.status(500).json({ error: 'Error interno del servidor' });
  });

  return app;
}

module.exports = { createApp, validarTitulo, parsearId, MAX_TITULO };
