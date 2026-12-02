const { abrirBaseDeDatos } = require('../../src/db');

describe('Repositorio SQLite', () => {
  let repo;
  beforeEach(() => { repo = abrirBaseDeDatos(':memory:'); });
  afterEach(() => repo.cerrar());

  test('crea y obtiene tareas con id autoincremental', () => {
    const a = repo.crear('Primera');
    const b = repo.crear('Segunda');
    expect([a.id, b.id]).toEqual([1, 2]);
    expect(repo.obtener(2)).toMatchObject({ titulo: 'Segunda', completada: false });
  });

  test('alternar cambia el estado y devuelve null si no existe', () => {
    repo.crear('X');
    expect(repo.alternar(1).completada).toBe(true);
    expect(repo.alternar(1).completada).toBe(false);
    expect(repo.alternar(42)).toBeNull();
  });

  test('eliminar devuelve true solo si existía', () => {
    repo.crear('X');
    expect(repo.eliminar(1)).toBe(true);
    expect(repo.eliminar(1)).toBe(false);
    expect(repo.contar()).toBe(0);
  });

  test('los ids no se reutilizan tras borrar', () => {
    repo.crear('A'); repo.eliminar(1);
    expect(repo.crear('B').id).toBe(2);
  });

  test('ping responde true', () => {
    expect(repo.ping()).toBe(true);
  });
});
