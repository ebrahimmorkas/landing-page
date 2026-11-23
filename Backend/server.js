// Must run before any other require, so every module sees process.env.
require('dotenv').config({ quiet: true });

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const connectDB = require('./config/dbConfig');
const { connectRedis, closeRedis } = require('./config/redisConfig');
const logger = require('./utils/logger');
// Middlewares
const { requestContext } = require('./middlewares/requestContext');
const vendorDetection = require('./middlewares/vendorDetection');
const loadVendorConfig = require('./middlewares/loadVendorConfig');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');
// Routes
const vendorRoutes = require('./routes/vendorRoutes');
const websiteMasterRoutes = require('./routes/websiteMasterRoutes');
const companyMasterRoutes = require('./routes/companyMasterRoutes');
const authRoutes = require('./routes/authRoutes');
const roleMasterRoutes = require('./routes/roleMasterRoutes');
const userManagementRoutes = require('./routes/userManagementRoutes');
const companySettingsRoutes = require('./routes/companySettingsRoutes');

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

app.get('/api/health', (req, res) => {
    try {
        res.json({ success: true, message: 'OK' });
    } catch (error) {
        logger.logException('Exception in health check', { error });
    }
});

// Platform-owner routes (vendors, website master, company master). They have
// no login, and the platform owner manages this data directly in MongoDB, so
// they are OFF unless ENABLE_PLATFORM_ROUTES=1 - never enable on a public server.
if (process.env.ENABLE_PLATFORM_ROUTES === '1') {
    app.use('/api/vendors', vendorRoutes);
    app.use('/api/website-master', websiteMasterRoutes);
    app.use('/api/company-master', companyMasterRoutes);
}

// Vendor website routes - the vendor comes from the request's domain, and its
// switches are loaded before any route runs.
const vendorScope = [vendorDetection, loadVendorConfig];
app.use('/api/auth', ...vendorScope, authRoutes);
app.use('/api/roles', ...vendorScope, roleMasterRoutes);
app.use('/api/users', ...vendorScope, userManagementRoutes);
app.use('/api/company-settings', ...vendorScope, companySettingsRoutes);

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
        if (process.env.IS_REDIS_SERVER_ON === '1') {
            await connectRedis();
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
