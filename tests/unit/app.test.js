const request = require('supertest');
const { createApp } = require('../../src/app');
const { abrirBaseDeDatos } = require('../../src/db');
const { crearLogger } = require('../../src/logger');

describe('API de tareas', () => {
  let app, repo;
  beforeEach(() => {
    repo = abrirBaseDeDatos(':memory:');
    app = createApp({ repo, logger: crearLogger('silent') });
  });
  afterEach(() => repo.cerrar());

  test('GET /health responde ok y verifica la base de datos', async () => {
    const r = await request(app).get('/health');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ estado: 'ok', baseDeDatos: 'ok' });
  });

  test('GET /health devuelve 503 si la base de datos falla', async () => {
    repo.ping = () => { throw new Error('db caída'); };
    const r = await request(app).get('/health');
    expect(r.status).toBe(503);
    expect(r.body.estado).toBe('error');
  });

  test('POST /api/tareas crea una tarea', async () => {
    const r = await request(app).post('/api/tareas').send({ titulo: 'Configurar pipeline' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ id: 1, titulo: 'Configurar pipeline', completada: false });
  });

  test('POST /api/tareas recorta espacios del título', async () => {
    const r = await request(app).post('/api/tareas').send({ titulo: '   hola   ' });
    expect(r.body.titulo).toBe('hola');
  });

  test('POST /api/tareas sin título devuelve 400', async () => {
    const r = await request(app).post('/api/tareas').send({});
    expect(r.status).toBe(400);
  });

  test('POST /api/tareas con título largo devuelve 400', async () => {
    const r = await request(app).post('/api/tareas').send({ titulo: 'x'.repeat(121) });
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/120/);
  });

  test('POST con JSON mal formado devuelve 400', async () => {
    const r = await request(app).post('/api/tareas').set('Content-Type', 'application/json').send('{no es json');
    expect(r.status).toBe(400);
  });

  test('GET /api/tareas lista las tareas creadas', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'A' });
    await request(app).post('/api/tareas').send({ titulo: 'B' });
    const r = await request(app).get('/api/tareas');
    expect(r.body.map(t => t.titulo)).toEqual(['A', 'B']);
  });

  test('GET /api/tareas/:id devuelve una tarea o 404', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Una' });
    expect((await request(app).get('/api/tareas/1')).body.titulo).toBe('Una');
    expect((await request(app).get('/api/tareas/99')).status).toBe(404);
    expect((await request(app).get('/api/tareas/abc')).status).toBe(404);
  });

  test('PATCH /api/tareas/:id alterna completada', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Escribir pruebas' });
    expect((await request(app).patch('/api/tareas/1')).body.completada).toBe(true);
    expect((await request(app).patch('/api/tareas/1')).body.completada).toBe(false);
  });

  test('PATCH de una tarea inexistente devuelve 404', async () => {
    expect((await request(app).patch('/api/tareas/99')).status).toBe(404);
  });

  test('DELETE /api/tareas/:id elimina la tarea', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Borrar' });
    expect((await request(app).delete('/api/tareas/1')).status).toBe(204);
    expect((await request(app).get('/api/tareas')).body).toEqual([]);
  });

  test('DELETE de una tarea inexistente o con id inválido devuelve 404', async () => {
    expect((await request(app).delete('/api/tareas/99')).status).toBe(404);
    expect((await request(app).delete('/api/tareas/-1')).status).toBe(404);
  });

  test('createApp exige un repositorio', () => {
    expect(() => createApp()).toThrow(/repositorio/);
  });
});

describe('Observabilidad', () => {
  let app, repo, lineas;
  beforeEach(() => {
    lineas = [];
    repo = abrirBaseDeDatos(':memory:');
    app = createApp({ repo, logger: crearLogger('info', (l) => lineas.push(JSON.parse(l))), debug: true });
  });
  afterEach(() => repo.cerrar());

  test('/metrics expone formato Prometheus con contadores por ruta', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Medir' });
    await request(app).get('/api/tareas/99');
    const r = await request(app).get('/metrics');
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/plain/);
    expect(r.text).toContain('http_requests_total{metodo="POST",ruta="/api/tareas",estado="201"} 1');
    expect(r.text).toContain('http_requests_total{metodo="GET",ruta="/api/tareas/:id",estado="404"} 1');
    expect(r.text).toContain('http_request_duration_seconds_count');
    expect(r.text).toContain('app_tareas_total 1');
  });

  test('/metrics.json resume solicitudes, errores y tareas', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Medir' });
    const r = await request(app).get('/metrics.json');
    expect(r.body).toMatchObject({ errores: 0, tareas: 1 });
    expect(r.body.solicitudes).toBeGreaterThanOrEqual(1);
  });

  test('un error 500 se cuenta en métricas y se registra en el log', async () => {
    const r = await request(app).get('/debug/error');
    expect(r.status).toBe(500);
    expect((await request(app).get('/metrics.json')).body.errores).toBe(1);
    expect(lineas.some(l => l.nivel === 'error' && l.evento === 'excepcion')).toBe(true);
    expect(lineas.some(l => l.nivel === 'error' && l.evento === 'http' && l.estado === 500)).toBe(true);
  });

  test('los logs son JSON con nivel según el estado HTTP y omiten /health', async () => {
    await request(app).get('/health');
    await request(app).post('/api/tareas').send({});
    const http = lineas.filter(l => l.evento === 'http');
    expect(http).toHaveLength(1);
    expect(http[0]).toMatchObject({ nivel: 'warn', metodo: 'POST', estado: 400 });
  });

  test('la ruta /debug/error no existe si debug está desactivado', async () => {
    const sinDebug = createApp({ repo, logger: crearLogger('silent'), debug: false });
    expect((await request(sinDebug).get('/debug/error')).status).toBe(404);
  });
});
