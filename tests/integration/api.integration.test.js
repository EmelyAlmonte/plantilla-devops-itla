// Pruebas de integración: servidor HTTP real + base de datos SQLite en archivo real.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../../src/app');
const { abrirBaseDeDatos } = require('../../src/db');
const { crearLogger } = require('../../src/logger');

function levantar(archivoDb) {
  const repo = abrirBaseDeDatos(archivoDb);
  const server = createApp({ repo, logger: crearLogger('silent') }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const cerrar = () => new Promise((ok) => server.close(() => { repo.cerrar(); ok(); }));
  return { base, cerrar };
}

const json = (base, ruta, opciones = {}) => fetch(base + ruta, {
  headers: { 'Content-Type': 'application/json' }, ...opciones
});

describe('Integración API + SQLite', () => {
  let dir, archivo;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tareas-')); archivo = path.join(dir, 'datos', 'tareas.db'); });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('los datos sobreviven a un reinicio del servidor', async () => {
    let s = levantar(archivo);
    await json(s.base, '/api/tareas', { method: 'POST', body: JSON.stringify({ titulo: 'Persistente' }) });
    await json(s.base, '/api/tareas/1', { method: 'PATCH' });
    await s.cerrar();

    s = levantar(archivo); // "reinicio": nueva app, misma base de datos
    const tareas = await (await json(s.base, '/api/tareas')).json();
    await s.cerrar();
    expect(tareas).toHaveLength(1);
    expect(tareas[0]).toMatchObject({ titulo: 'Persistente', completada: true });
  });

  test('flujo completo crear → listar → completar → borrar por HTTP', async () => {
    const s = levantar(archivo);
    try {
      const creada = await (await json(s.base, '/api/tareas', { method: 'POST', body: JSON.stringify({ titulo: 'Flujo' }) })).json();
      expect((await (await json(s.base, '/api/tareas')).json())).toHaveLength(1);
      expect((await (await json(s.base, `/api/tareas/${creada.id}`, { method: 'PATCH' })).json()).completada).toBe(true);
      expect((await json(s.base, `/api/tareas/${creada.id}`, { method: 'DELETE' })).status).toBe(204);
      expect((await (await json(s.base, '/api/tareas')).json())).toEqual([]);
    } finally { await s.cerrar(); }
  });

  test('/health y /metrics funcionan sobre el servidor real', async () => {
    const s = levantar(archivo);
    try {
      expect((await (await json(s.base, '/health')).json()).estado).toBe('ok');
      const texto = await (await json(s.base, '/metrics')).text();
      expect(texto).toContain('# TYPE http_requests_total counter');
    } finally { await s.cerrar(); }
  });

  test('sirve el frontend estático en /', async () => {
    const s = levantar(archivo);
    try {
      const r = await json(s.base, '/');
      expect(r.status).toBe(200);
      expect(await r.text()).toContain('Lista de tareas');
    } finally { await s.cerrar(); }
  });
});
