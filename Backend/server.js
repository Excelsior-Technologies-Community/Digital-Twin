require('dotenv').config();
const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const compression = require('compression');
const sequelize = require('./config/db');
const { ensureSchemaColumns, ensureDatabaseIndexes } = require('./utils/ensureIndexes');
const twinRoutes = require('./routes/twinRoutes');
const authRoutes = require('./routes/authRoutes');
const mcpRoutes = require('./routes/mcpRoutes');
const a2aWellKnownRoutes = require('./routes/a2aWellKnownRoutes');
const a2aRoutes = require('./routes/a2aRoutes');
const { attachVoiceWebSocketServer } = require('./routes/voiceWsServer');
const { getSitemapXml } = require('./controllers/seoController');
const { createCsrfOriginGuard } = require('./middlewares/csrfOriginGuard');
const { mcpRequestLimiter, a2aDiscoveryLimiter } = require('./middlewares/rateLimiters');
const { notFoundHandler, errorHandler } = require('./middlewares/errorMiddleware');
require('./models/User');
require('./models/OtpVerification');
require('./models/UserLoginLog');
require('./models/Twin');
require('./models/TwinConversation');
require('./models/A2ATask');

const app = express();

app.set('trust proxy', 1);

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
];

const configuredOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  : [];

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && configuredOrigins.length === 0) {
  throw new Error('CORS_ORIGINS environment variable is required in production.');
}

const allowedOrigins = configuredOrigins.length > 0 ? configuredOrigins : DEFAULT_DEV_ORIGINS;

app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    frameguard: { action: 'deny' },
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        imgSrc: ["'self'"],
        upgradeInsecureRequests: isProduction ? [] : null,
      },
    },
  })
);

app.use(
  compression({
    filter: (req, res) => {
      if (req.headers['x-no-compression']) {
        return false;
      }
      const contentType = res.getHeader('Content-Type');
      if (String(contentType || '').includes('text/event-stream')) {
        return false;
      }
      return compression.filter(req, res);
    },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const corsError = new Error('Origin not allowed by CORS policy.');
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-edit-token',
      'mcp-session-id',
      'Last-Event-ID',
      'mcp-protocol-version',
      'A2A-Version',
      'A2A-Extensions',
    ],
    exposedHeaders: [
      'RateLimit',
      'RateLimit-Policy',
      'RateLimit-Limit',
      'RateLimit-Remaining',
      'RateLimit-Reset',
      'Retry-After',
      'mcp-session-id',
      'A2A-Version',
      'A2A-Extensions',
    ],
  })
);

app.use(express.json({ limit: '64kb' }));
app.use(express.urlencoded({ extended: true, limit: '64kb' }));
app.use(cookieParser());

app.use((req, res, next) => {
  if (req.originalUrl === '/favicon.ico') {
    return next();
  }
  const startNs = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    console.log(`[${req.method}] ${req.originalUrl} ${res.statusCode} - ${durationMs.toFixed(1)}ms`);
  });
  next();
});

app.get('/api/health', async (req, res) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
  try {
    await sequelize.authenticate();
    return res.status(200).json({
      status: 'ok',
      db: 'connected',
      geminiConfigured,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Health check database connectivity error:', err.message);
    return res.status(503).json({
      status: 'degraded',
      db: 'disconnected',
      geminiConfigured,
      timestamp: new Date().toISOString(),
    });
  }
});

app.use('/api', createCsrfOriginGuard(allowedOrigins));
app.use('/api/auth', authRoutes);
app.use('/api/twins', twinRoutes);
app.use(
  '/uploads/avatars',
  express.static(path.join(__dirname, 'uploads', 'avatars'), {
    maxAge: '7d',
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  })
);
app.get('/sitemap.xml', getSitemapXml);
app.use('/mcp', mcpRequestLimiter, mcpRoutes);
app.use('/.well-known', a2aDiscoveryLimiter, a2aWellKnownRoutes);
app.use('/a2a', a2aRoutes);

const shouldExposeApiDocs =
  process.env.NODE_ENV !== 'production' || process.env.ENABLE_API_DOCS === 'true';

if (shouldExposeApiDocs) {
  const swaggerUi = require('swagger-ui-express');
  const openApiSpec = require('./docs/openapi');
  const docsCsp = helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      fontSrc: ["'self'", 'data:'],
      connectSrc: ["'self'", ...allowedOrigins],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: null,
    },
  });

  app.get('/api/docs.json', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(openApiSpec);
  });

  app.use(
    '/api/docs',
    docsCsp,
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, {
      explorer: false,
      customSiteTitle: 'Digital Twin API Docs',
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        docExpansion: 'list',
      },
    })
  );
}

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
let server = null;
let voiceWsHandle = null;
let isShuttingDown = false;

const gracefulShutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`Received ${signal}, initiating graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out, forcing process exit.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (voiceWsHandle) {
      voiceWsHandle.closeAll();
      voiceWsHandle = null;
    }
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await sequelize.close();
    console.log('Server and database connections closed.');
    process.exit(0);
  } catch (err) {
    console.error('Graceful shutdown failed:', err.message);
    process.exit(1);
  }
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

const startServer = async () => {
  try {
    await ensureSchemaColumns(sequelize);
    await sequelize.sync();
    await ensureDatabaseIndexes(sequelize);
    console.log('MySQL Database Connected & Synced');
    server = http.createServer(app);
    voiceWsHandle = attachVoiceWebSocketServer(server, { allowedOrigins });
    server.listen(PORT, () => console.log(`Server running on port ${PORT}...`));
  } catch (err) {
    console.error('Database sync failed:', err.message);
    process.exitCode = 1;
  }
};

startServer();
