const pino = require('pino');
const fs = require('fs');
const path = require('path');

const isProd = process.env.NODE_ENV === 'production';

// Production: JSON lines to logs/app.log (async). Development: pretty, coloured
// console output. The logs directory and file are only created in production,
// so local runs don't leave an empty logs/app.log behind.
function buildDestination() {
  try {
    if (!isProd) {
      return pino.transport({
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname'
        }
      });
    }

    const logsDir = path.join(__dirname, '../logs');
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }

    return pino.destination({
      dest: path.join(logsDir, 'app.log'),
      sync: false
    });
  } catch (error) {
    // The logger isn't built yet, so the console is the only place to report this.
    console.error('Failed to set up the log destination', error);
    throw error;
  }
}

const logger = pino(
  {
    level: process.env.LOG_LEVEL || 'info',
    base: null, // removes pid, hostname noise
    timestamp: pino.stdTimeFunctions.isoTime
  },
  buildDestination()
);

module.exports = logger;
