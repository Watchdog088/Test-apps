"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.io = exports.app = void 0;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config();
let Sentry = null;
try {
    if (process.env.SENTRY_DSN) {
        Sentry = require('@sentry/node');
        Sentry.init({
            dsn: process.env.SENTRY_DSN,
            environment: process.env.NODE_ENV || 'production',
            tracesSampleRate: 0.1,
        });
        console.log('✓ Sentry error tracking initialized');
    }
}
catch { }
const auth_1 = __importDefault(require("./routes/auth"));
const users_1 = __importDefault(require("./routes/users"));
const posts_1 = __importDefault(require("./routes/posts"));
const messages_1 = __importDefault(require("./routes/messages"));
const upload_1 = __importDefault(require("./routes/upload"));
const dating_1 = __importDefault(require("./routes/dating"));
const streaming_1 = __importDefault(require("./routes/streaming"));
const wallet_1 = __importDefault(require("./routes/wallet"));
const notifications_1 = __importDefault(require("./routes/notifications"));
const notifications_proxy_1 = __importDefault(require("./routes/notifications-proxy"));
const friends_1 = __importDefault(require("./routes/friends"));
const groups_1 = __importDefault(require("./routes/groups"));
const events_1 = __importDefault(require("./routes/events"));
const stories_1 = __importDefault(require("./routes/stories"));
const search_1 = __importDefault(require("./routes/search"));
const marketplace_payments_1 = __importDefault(require("./routes/marketplace-payments"));
const marketplace_shipping_1 = __importDefault(require("./routes/marketplace-shipping"));
const kyc_1 = __importDefault(require("./routes/kyc"));
const billing_1 = __importDefault(require("./routes/billing"));
const admin_1 = __importDefault(require("./routes/admin"));
const admin_team_1 = __importDefault(require("./routes/admin-team"));
const calls_1 = __importDefault(require("./routes/calls"));
const settings_1 = __importDefault(require("./routes/settings"));
const media_1 = __importDefault(require("./routes/media"));
const music_1 = __importDefault(require("./routes/music"));
const creator_1 = __importDefault(require("./routes/creator"));
const monetization_1 = __importDefault(require("./routes/monetization"));
const premium_1 = __importDefault(require("./routes/premium"));
const help_1 = __importDefault(require("./routes/help"));
const health_1 = __importDefault(require("./routes/health"));
const business_1 = __importDefault(require("./routes/business"));
const gaming_1 = __importDefault(require("./routes/gaming"));
const gamification_1 = __importDefault(require("./routes/gamification"));
const arvr_1 = __importDefault(require("./routes/arvr"));
const chatbot_1 = __importDefault(require("./routes/chatbot"));
const consent_1 = require("./routes/consent");
const content_control_1 = __importDefault(require("./routes/content-control"));
const video_music_1 = __importDefault(require("./routes/video-music"));
const enterprise_1 = __importDefault(require("./routes/enterprise"));
const auth_extensions_1 = __importDefault(require("./routes/auth-extensions"));
const marketplace_1 = __importDefault(require("./routes/marketplace"));
const sockets_1 = require("./sockets");
const email_worker_1 = require("./workers/email-worker");
const push_worker_1 = require("./workers/push-worker");
const bullmq_queue_1 = require("./services/bullmq-queue");
const errorHandler_1 = require("./middleware/errorHandler");
const auth_middleware_1 = require("./middleware/auth.middleware");
const authMiddleware = auth_middleware_1.authMiddleware;
const ALLOWED_ORIGINS = [
    'http://localhost:5173',
    'http://localhost:3000',
    'https://lynkapp.com',
    'https://www.lynkapp.com',
    'https://lynkapp.net',
    'https://www.lynkapp.net',
    'https://api.lynkapp.net',
    'https://lynkapp-c7db1.web.app',
    'https://lynkapp-c7db1.firebaseapp.com',
    process.env.FRONTEND_URL,
].filter(Boolean);
const app = (0, express_1.default)();
exports.app = app;
app.set('trust proxy', 1);
const httpServer = (0, http_1.createServer)(app);
const io = new socket_io_1.Server(httpServer, {
    cors: {
        origin: (origin, callback) => {
            if (!origin)
                return callback(null, true);
            if (ALLOWED_ORIGINS.includes(origin))
                return callback(null, true);
            callback(new Error(`Socket.IO CORS: origin ${origin} not allowed`));
        },
        credentials: true
    },
    transports: ['websocket', 'polling']
});
exports.io = io;
app.use((0, helmet_1.default)({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        if (!origin)
            return callback(null, true);
        if (ALLOWED_ORIGINS.includes(origin))
            return callback(null, true);
        callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
}));
app.use((0, compression_1.default)());
app.use('/api/v1/wallet/webhook/stripe', express_1.default.raw({ type: 'application/json' }));
app.use('/api/v1/marketplace/payments/webhook', express_1.default.raw({ type: 'application/json' }));
app.use('/api/v1/streaming/webhook/mux', express_1.default.raw({ type: 'application/json' }));
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads')));
app.use('/api/', (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests from this IP, please try again later.' }
}));
const authRateLimit = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many auth attempts. Please try again in 15 minutes.' },
    skipSuccessfulRequests: true,
});
app.get('/health', (_req, res) => {
    res.json({
        status: 'OK',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        version: '2.0.0',
        routes: 36,
        services: {
            api: 'operational',
            websocket: io.engine.clientsCount > 0 ? 'connected' : 'ready',
        }
    });
});
const V1 = '/api/v1';
app.use(`${V1}/auth/login`, authRateLimit);
app.use(`${V1}/auth/register`, authRateLimit);
app.use(`${V1}/auth/forgot-password`, authRateLimit);
app.use(`${V1}/auth`, auth_1.default);
app.use(`${V1}/health`, health_1.default);
app.use(`${V1}/notifications/proxy`, notifications_proxy_1.default);
app.use(`${V1}/streaming`, streaming_1.default);
app.use(`${V1}/wallet`, wallet_1.default);
app.post(`${V1}/marketplace/payments/webhook`, (req, res, next) => {
    req.url = '/webhook';
    return marketplace_payments_1.default(req, res, next);
});
app.use(`${V1}/users`, authMiddleware, users_1.default);
app.use(`${V1}/posts`, authMiddleware, posts_1.default);
app.use(`${V1}/messages`, authMiddleware, messages_1.default);
app.use(`${V1}/upload`, authMiddleware, upload_1.default);
app.use(`${V1}/dating`, authMiddleware, dating_1.default);
app.use(`${V1}/notifications`, authMiddleware, notifications_1.default);
app.use(`${V1}/friends`, authMiddleware, friends_1.default);
app.use(`${V1}/groups`, authMiddleware, groups_1.default);
app.use(`${V1}/events`, authMiddleware, events_1.default);
app.use(`${V1}/stories`, authMiddleware, stories_1.default);
app.use(`${V1}/search`, authMiddleware, search_1.default);
app.post(`${V1}/marketplace/shipping/rates`, (req, res, next) => {
    req.url = '/rates';
    return marketplace_shipping_1.default(req, res, next);
});
app.use(`${V1}/marketplace/shipping`, authMiddleware, marketplace_shipping_1.default);
app.use(`${V1}/marketplace/payments`, authMiddleware, marketplace_payments_1.default);
app.use(`${V1}/kyc`, authMiddleware, kyc_1.default);
app.use(`${V1}/billing`, authMiddleware, billing_1.default);
app.use(`${V1}/admin-team`, admin_team_1.default);
app.use(`${V1}/admin`, authMiddleware, admin_1.default);
app.use(`${V1}/calls`, authMiddleware, calls_1.default);
app.use(`${V1}/settings`, authMiddleware, settings_1.default);
app.use(`${V1}/media`, authMiddleware, media_1.default);
app.use(`${V1}/music`, authMiddleware, music_1.default);
app.use(`${V1}/creator`, authMiddleware, creator_1.default);
app.use(`${V1}/monetization`, authMiddleware, monetization_1.default);
app.use(`${V1}/premium`, authMiddleware, premium_1.default);
app.use(`${V1}/help`, authMiddleware, help_1.default);
app.use(`${V1}/business`, authMiddleware, business_1.default);
app.use(`${V1}/gaming`, authMiddleware, gaming_1.default);
app.use(`${V1}/gamification`, authMiddleware, gamification_1.default);
app.use(`${V1}/arvr`, authMiddleware, arvr_1.default);
app.use(`${V1}/chatbot`, authMiddleware, chatbot_1.default);
app.use(`${V1}/consent`, authMiddleware, consent_1.consentRoutes);
app.use(`${V1}/content-control`, authMiddleware, content_control_1.default);
app.use(`${V1}/video-music`, authMiddleware, video_music_1.default);
app.use(`${V1}/enterprise`, authMiddleware, enterprise_1.default);
app.use(`${V1}/auth`, auth_extensions_1.default);
app.use(`${V1}/marketplace`, authMiddleware, marketplace_1.default);
app.use((req, res) => {
    res.status(404).json({ error: 'Not Found', message: `${req.method} ${req.url} not found` });
});
app.use(errorHandler_1.errorHandler);
const PORT = process.env.PORT || 3001;
async function startServer() {
    try {
        (0, sockets_1.initializeSocket)(httpServer);
        console.log('✓ Socket.IO initialized — real-time is LIVE');
        (0, email_worker_1.startEmailWorker)();
        (0, push_worker_1.startPushWorker)();
        (0, bullmq_queue_1.scheduleRepeatJobs)();
        console.log('✓ BullMQ workers started (email, push, repeat jobs)');
        httpServer.listen(PORT, () => {
            console.log(`
╔═══════════════════════════════════════════════════════════╗
║          LynkApp / ConnectHub Backend  v2.0               ║
╠═══════════════════════════════════════════════════════════╣
║  Status:       ✓ Running                                  ║
║  Port:         ${String(PORT).padEnd(10)}                           ║
║  Routes:       36 mounted                                 ║
║  Socket.IO:    ✓ Enabled                                  ║
║  BullMQ:       ✓ Workers running                          ║
║  API:          /api/v1                                    ║
║  Health:       /health                                    ║
╚═══════════════════════════════════════════════════════════╝`);
        });
    }
    catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
}
startServer();
process.on('SIGTERM', () => httpServer.close(() => process.exit(0)));
process.on('SIGINT', () => httpServer.close(() => process.exit(0)));
//# sourceMappingURL=server.js.map