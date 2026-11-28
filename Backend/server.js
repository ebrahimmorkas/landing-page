// Must run before any other require, so every module sees process.env.
require('dotenv').config({ quiet: true });

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const connectDB = require('./config/dbConfig');
const storageConfig = require('./config/storageConfig');
const { connectRedis, closeRedis } = require('./config/redisConfig');
const logger = require('./utils/logger');
const { sweepStaleTempFiles } = require('./utils/tempUploads');
// Middlewares
const { requestContext } = require('./middlewares/requestContext');
const vendorDetection = require('./middlewares/vendorDetection');
const ensureVendorDataCached = require('./middlewares/ensureVendorDataCached');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');
// Routes
const authRoutes = require('./routes/authRoutes');
const roleMasterRoutes = require('./routes/roleMasterRoutes');
const userManagementRoutes = require('./routes/userManagementRoutes');
const companySettingsRoutes = require('./routes/companySettingsRoutes');
const mediaRoutes = require('./routes/mediaRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const bannerRoutes = require('./routes/bannerRoutes');
const pageContentRoutes = require('./routes/pageContentRoutes');
const siteRoutes = require('./routes/siteRoutes');

const app = express();

// Must be first: lets the logger reach req/res from anywhere in the request.
app.use(requestContext);
app.set('trust proxy', true);
app.use(cors({
    origin: (process.env.CORS_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean),
    credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Images, videos and files stored with the 'local' provider. File names are
// random and never reused, so browsers may cache them for a year. Videos can
// be streamed (Range requests are supported).
const setStaticFileHeaders = (res) => {
    try {
        res.setHeader('X-Content-Type-Options', 'nosniff');
    } catch (error) {
        logger.logWarning('Could not set static file headers', { error });
    }
};
app.use(storageConfig.local.route, express.static(storageConfig.local.basePath, {
    index: false,
    dotfiles: 'deny',
    redirect: false,
    maxAge: '365d',
    immutable: true,
    setHeaders: setStaticFileHeaders
}));

app.get('/api/health', (req, res) => {
    try {
        res.json({ success: true, message: 'OK' });
    } catch (error) {
        logger.logException('Exception in health check', { error });
    }
});

// There are no platform-owner routes: Vendor, WebsiteMaster and CompanyMaster
// are managed directly in MongoDB.

// Vendor website routes - the vendor comes from the request's domain, and its
// switches are loaded before any route runs.
const vendorScope = [vendorDetection, ensureVendorDataCached];
app.use('/api/auth', ...vendorScope, authRoutes);
app.use('/api/roles', ...vendorScope, roleMasterRoutes);
app.use('/api/users', ...vendorScope, userManagementRoutes);
app.use('/api/company-settings', ...vendorScope, companySettingsRoutes);
app.use('/api/media', ...vendorScope, mediaRoutes);
app.use('/api/announcements', ...vendorScope, announcementRoutes);
app.use('/api/banners', ...vendorScope, bannerRoutes);
app.use('/api/page-content', ...vendorScope, pageContentRoutes);
app.use('/api/site', ...vendorScope, siteRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

// Exceptions outside any request still reach ErrorLog. The process is in an
// unknown state after an uncaught exception, so it exits once the record is
// saved (or after 3s) and the process manager restarts it.
process.on('unhandledRejection', (reason) => {
    try {
        logger.logFatal('Unhandled promise rejection', reason);
    } catch (error) {
        console.error('Failed to log unhandled rejection', error, reason);
    }
});
const exitAfterCrash = () => {
    try {
        process.exit(1);
    } catch (error) {
        console.error('Failed to exit after a crash', error);
    }
};
process.on('uncaughtException', (error) => {
    try {
        setTimeout(exitAfterCrash, 3000).unref();
        logger.logFatal('Uncaught exception', error).finally(exitAfterCrash);
    } catch (logError) {
        console.error('Failed to log uncaught exception', logError, error);
        exitAfterCrash();
    }
});

const PORT = process.env.PORT || 5000;

const shutdown = async (server, signal) => {
    try {
        logger.logInfo(`${signal} received, shutting down`);
        server.close();
        await closeRedis();
        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        await logger.logFatal('Error during shutdown', error);
        process.exit(1);
    }
};

const start = async () => {
    try {
        await connectDB();
        // Not awaited: startup never waits on disk cleanup.
        sweepStaleTempFiles();
        if (process.env.IS_REDIS_SERVER_ON === '1') {
            // Returns at once; the app uses MongoDB until Redis is ready.
            connectRedis();
        }

        const server = app.listen(PORT, () => {
            try {
                logger.logInfo(`Server running on port ${PORT}`);
            } catch (error) {
                console.error('Failed to log server start', error);
            }
        });

        process.on('SIGINT', () => shutdown(server, 'SIGINT'));
        process.on('SIGTERM', () => shutdown(server, 'SIGTERM'));
    } catch (error) {
        await logger.logFatal('Server failed to start', error);
        process.exit(1);
    }
};

start();
