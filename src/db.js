// Capa de persistencia con SQLite (better-sqlite3). Ruta configurable con DB_PATH; ':memory:' para pruebas.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

function abrirBaseDeDatos(archivo = process.env.DB_PATH || './data/tareas.db') {
  if (archivo !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(archivo)), { recursive: true });
  const db = new Database(archivo);
  if (archivo !== ':memory:') db.pragma('journal_mode = WAL');
  db.exec(`CREATE TABLE IF NOT EXISTS tareas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    completada INTEGER NOT NULL DEFAULT 0,
    creada_en TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  const aTarea = (f) => f && { id: f.id, titulo: f.titulo, completada: Boolean(f.completada), creadaEn: f.creada_en };
  const q = {
    listar: db.prepare('SELECT * FROM tareas ORDER BY id'),
    obtener: db.prepare('SELECT * FROM tareas WHERE id = ?'),
    crear: db.prepare('INSERT INTO tareas (titulo) VALUES (?)'),
    alternar: db.prepare('UPDATE tareas SET completada = 1 - completada WHERE id = ?'),
    eliminar: db.prepare('DELETE FROM tareas WHERE id = ?'),
    contar: db.prepare('SELECT COUNT(*) AS n FROM tareas'),
    ping: db.prepare('SELECT 1 AS ok')
  };

  return {
    listar: () => q.listar.all().map(aTarea),
    obtener: (id) => aTarea(q.obtener.get(id)),
    crear(titulo) {
      const { lastInsertRowid } = q.crear.run(titulo);
      return aTarea(q.obtener.get(lastInsertRowid));
    },
    alternar(id) {
      if (q.alternar.run(id).changes === 0) return null;
      return aTarea(q.obtener.get(id));
    },
    eliminar: (id) => q.eliminar.run(id).changes > 0,
    contar: () => q.contar.get().n,
    ping: () => q.ping.get().ok === 1,
    cerrar: () => db.close()
  };
}

module.exports = { abrirBaseDeDatos };
