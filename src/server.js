const { createApp } = require('./app');
const { abrirBaseDeDatos } = require('./db');
const { crearLogger } = require('./logger');

const PORT = process.env.PORT || 3000;
const logger = crearLogger();
const repo = abrirBaseDeDatos();
const server = createApp({ repo, logger }).listen(PORT, () => logger.info({ evento: 'inicio', puerto: Number(PORT) }));

// Apagado ordenado: Docker envía SIGTERM al detener el contenedor.
function apagar(senal) {
  logger.info({ evento: 'apagado', senal });
  server.close(() => { repo.cerrar(); process.exit(0); });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', () => apagar('SIGTERM'));
process.on('SIGINT', () => apagar('SIGINT'));
