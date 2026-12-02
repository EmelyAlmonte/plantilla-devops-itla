// Logger JSON: una línea por evento en stdout. Docker + Promtail lo envían a Loki (logs centralizados).
const NIVELES = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

function crearLogger(nivelMinimo = process.env.LOG_LEVEL || 'info', salida = console.log) {
  const umbral = NIVELES[nivelMinimo] ?? NIVELES.info;
  const escribir = (nivel, datos) => {
    if (NIVELES[nivel] < umbral) return;
    salida(JSON.stringify({ ts: new Date().toISOString(), nivel, ...datos }));
  };
  return {
    debug: (d) => escribir('debug', d),
    info: (d) => escribir('info', d),
    warn: (d) => escribir('warn', d),
    error: (d) => escribir('error', d)
  };
}

module.exports = { crearLogger };
