const { crearMetricas } = require('../../src/metrics');
const { crearLogger } = require('../../src/logger');
const { validarTitulo, parsearId } = require('../../src/app');

describe('metrics', () => {
  test('acumula solicitudes y cuenta solo los 5xx como errores', () => {
    const m = crearMetricas();
    m.registrar('GET', '/a', 200, 0.01);
    m.registrar('GET', '/a', 404, 0.02);
    m.registrar('GET', '/a', 500, 0.03);
    expect(m.totales()).toEqual({ solicitudes: 3, errores: 1 });
  });

  test('app_errores_5xx_total existe en 0 desde el inicio y cuenta solo los 5xx', () => {
    const m = crearMetricas();
    expect(m.renderizar()).toContain('app_errores_5xx_total 0');
    m.registrar('GET', '/a', 404, 0.01);
    m.registrar('GET', '/a', 500, 0.01);
    m.registrar('GET', '/a', 503, 0.01);
    expect(m.renderizar()).toContain('app_errores_5xx_total 2');
  });

  test('el histograma es acumulativo', () => {
    const m = crearMetricas();
    m.registrar('GET', '/a', 200, 0.004);
    m.registrar('GET', '/a', 200, 0.3);
    const t = m.renderizar();
    expect(t).toContain('http_request_duration_seconds_bucket{le="0.005"} 1');
    expect(t).toContain('http_request_duration_seconds_bucket{le="0.5"} 2');
    expect(t).toContain('http_request_duration_seconds_bucket{le="+Inf"} 2');
  });
});

describe('logger', () => {
  test('respeta el nivel mínimo y escribe JSON', () => {
    const salida = [];
    const log = crearLogger('warn', (l) => salida.push(JSON.parse(l)));
    log.info({ evento: 'a' });
    log.warn({ evento: 'b' });
    log.error({ evento: 'c' });
    expect(salida.map(l => l.evento)).toEqual(['b', 'c']);
    expect(salida[0]).toHaveProperty('ts');
  });

  test('un nivel desconocido usa info por defecto', () => {
    const salida = [];
    const log = crearLogger('inventado', (l) => salida.push(l));
    log.debug({}); log.info({});
    expect(salida).toHaveLength(1);
  });
});

describe('validaciones', () => {
  test('validarTitulo', () => {
    expect(validarTitulo('  ok ')).toEqual({ titulo: 'ok' });
    expect(validarTitulo('')).toHaveProperty('error');
    expect(validarTitulo(123)).toHaveProperty('error');
    expect(validarTitulo('x'.repeat(121))).toHaveProperty('error');
  });

  test('parsearId acepta solo enteros positivos', () => {
    expect(parsearId('5')).toBe(5);
    expect(parsearId('0')).toBeNull();
    expect(parsearId('1.5')).toBeNull();
    expect(parsearId('abc')).toBeNull();
  });
});
