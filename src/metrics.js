// Métricas en formato de texto de Prometheus, sin dependencias externas.
const BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5];

function crearMetricas() {
  const inicio = Date.now();
  const solicitudes = new Map(); // "metodo|ruta|estado" -> cantidad
  const duracion = { buckets: BUCKETS.map(() => 0), suma: 0, cuenta: 0 };
  let errores5xx = 0; // existe desde el arranque en 0: así Prometheus puede calcular increase() desde el primer error

  function registrar(metodo, ruta, estado, segundos) {
    const clave = `${metodo}|${ruta}|${estado}`;
    solicitudes.set(clave, (solicitudes.get(clave) || 0) + 1);
    if (estado >= 500) errores5xx += 1;
    duracion.suma += segundos;
    duracion.cuenta += 1;
    BUCKETS.forEach((limite, i) => { if (segundos <= limite) duracion.buckets[i] += 1; });
  }

  function totales() {
    let total = 0;
    let errores = 0;
    for (const [clave, n] of solicitudes) {
      total += n;
      if (Number(clave.split('|')[2]) >= 500) errores += n;
    }
    return { solicitudes: total, errores };
  }

  function renderizar(gauges = {}) {
    const l = [];
    l.push('# HELP http_requests_total Solicitudes HTTP recibidas.', '# TYPE http_requests_total counter');
    for (const [clave, n] of solicitudes) {
      const [metodo, ruta, estado] = clave.split('|');
      l.push(`http_requests_total{metodo="${metodo}",ruta="${ruta}",estado="${estado}"} ${n}`);
    }
    l.push('# HELP app_errores_5xx_total Respuestas HTTP con error del servidor (5xx).', '# TYPE app_errores_5xx_total counter');
    l.push(`app_errores_5xx_total ${errores5xx}`);
    l.push('# HELP http_request_duration_seconds Duración de las solicitudes HTTP.', '# TYPE http_request_duration_seconds histogram');
    BUCKETS.forEach((limite, i) => l.push(`http_request_duration_seconds_bucket{le="${limite}"} ${duracion.buckets[i]}`));
    l.push(`http_request_duration_seconds_bucket{le="+Inf"} ${duracion.cuenta}`);
    l.push(`http_request_duration_seconds_sum ${duracion.suma}`, `http_request_duration_seconds_count ${duracion.cuenta}`);
    l.push('# HELP app_uptime_seconds Segundos desde que inició la aplicación.', '# TYPE app_uptime_seconds gauge');
    l.push(`app_uptime_seconds ${Math.round((Date.now() - inicio) / 1000)}`);
    for (const [nombre, valor] of Object.entries(gauges)) {
      l.push(`# TYPE ${nombre} gauge`, `${nombre} ${valor}`);
    }
    return l.join('\n') + '\n';
  }

  return { registrar, totales, renderizar, inicio };
}

module.exports = { crearMetricas, BUCKETS };
