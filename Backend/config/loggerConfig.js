const pino = require('pino');
const path = require('path');

const isProd = process.env.NODE_ENV === 'production';

// Rotated log files kept besides the active one (one file per day, or sooner
// when a file reaches LOG_FILE_MAX_SIZE). Older files are removed, so the
// logs folder never grows without limit.
const DEFAULT_LOG_FILES_KEPT = 14;
const DEFAULT_LOG_FILE_MAX_SIZE = '50m';

const readPositiveInt = (value, fallback) => {
  try {
    const number = Number.parseInt(value, 10);
    return Number.isInteger(number) && number > 0 ? number : fallback;
  } catch (error) {
    throw error;
  }
};

// Production: JSON lines to logs/app.<date>.<n>.log, rotated daily and by
// size (pino-roll, in a worker thread so writing never blocks a request).
// Development: pretty, coloured console output. The logs directory is only
// created in production, so local runs don't leave an empty folder behind.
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

    return pino.transport({
      target: 'pino-roll',
      options: {
        file: path.join(__dirname, '../logs/app'),
        extension: '.log',
        frequency: 'daily',
        dateFormat: 'yyyy-MM-dd',
        size: process.env.LOG_FILE_MAX_SIZE || DEFAULT_LOG_FILE_MAX_SIZE,
        mkdir: true,
        limit: {
          count: readPositiveInt(process.env.LOG_FILES_KEPT, DEFAULT_LOG_FILES_KEPT),
          // Also removes files left by earlier runs / restarts.
          removeOtherLogFiles: true
        }
      }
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
