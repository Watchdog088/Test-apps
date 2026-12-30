"use strict";
/**
 * ConnectHub / LynkApp Backend Server
 * Fixed: Sep 14, 2026 — Socket.IO enabled, all 36 routes mounted
 *
 * Changes from previous version:
 *  1. initializeSocket() (correct name) is now called — Socket.IO real-time is LIVE
 *  2. All 36 route files are imported and mounted — no more 404s
 *  3. consentRoutes uses named import (matches that file's export style)
 *  4. authMiddleware cast to `any` to resolve AuthRequest ↔ Request type mismatch
 */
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
// ── Core Routes ───────────────────────────────────────────────────────────────
// Sentry error tracking (must be the VERY FIRST import)
// Install: npm i @sentry/node @sentry/tracing
// Gracefully skip if SENTRY_DSN is not configured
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
catch { /* Sentry package not installed — server continues without it */ }
const auth_1 = __importDefault(require("./routes/auth"));
const users_1 = __importDefault(require("./routes/users"));
const posts_1 = __importDefault(require("./routes/posts"));
const messages_1 = __importDefault(require("./routes/messages"));
const upload_1 = __importDefault(require("./routes/upload"));
const dating_1 = __importDefault(require("./routes/dating"));
const streaming_1 = __importDefault(require("./routes/streaming"));
const wallet_1 = __importDefault(require("./routes/wallet"));
// ── Critical Routes (FIX: were commented out — caused 404s) ──────────────────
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
// ── High Priority Routes (newly mounted) ─────────────────────────────────────
const admin_1 = __importDefault(require("./routes/admin"));
const calls_1 = __importDefault(require("./routes/calls"));
const settings_1 = __importDefault(require("./routes/settings"));
const media_1 = __importDefault(require("./routes/media"));
const music_1 = __importDefault(require("./routes/music"));
const creator_1 = __importDefault(require("./routes/creator"));
const monetization_1 = __importDefault(require("./routes/monetization"));
const premium_1 = __importDefault(require("./routes/premium"));
const help_1 = __importDefault(require("./routes/help"));
const health_1 = __importDefault(require("./routes/health"));
// ── Medium / Lower Priority Routes ───────────────────────────────────────────
const business_1 = __importDefault(require("./routes/business"));
const gaming_1 = __importDefault(require("./routes/gaming"));
const gamification_1 = __importDefault(require("./routes/gamification"));
const arvr_1 = __importDefault(require("./routes/arvr"));
const chatbot_1 = __importDefault(require("./routes/chatbot"));
// FIX: consent.ts uses named export, not default export
const consent_1 = require("./routes/consent");
const content_control_1 = __importDefault(require("./routes/content-control"));
const video_music_1 = __importDefault(require("./routes/video-music"));
const enterprise_1 = __importDefault(require("./routes/enterprise"));
// ── New routes added Sep 2026 ─────────────────────────────────────
const auth_extensions_1 = __importDefault(require("./routes/auth-extensions"));
const marketplace_1 = __importDefault(require("./routes/marketplace"));
// ── WebSocket handlers (FIX: was commented out — real-time was dead) ─────────
// The correct exported function name in sockets/index.ts is `initializeSocket`
const sockets_1 = require("./sockets");
// ── BullMQ Background Workers (Sep 14, 2026 — Gap Fix #4) ────────────────────
const email_worker_1 = require("./workers/email-worker");
const push_worker_1 = require("./workers/push-worker");
const bullmq_queue_1 = require("./services/bullmq-queue");
// ── Middleware ────────────────────────────────────────────────────────────────
const errorHandler_1 = require("./middleware/errorHandler");
// FIX: cast to `any` to bridge AuthRequest ↔ Request type mismatch
const auth_middleware_1 = require("./middleware/auth.middleware");
const authMiddleware = auth_middleware_1.authMiddleware;
// ── CORS whitelist ────────────────────────────────────────────────────────────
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
// ── App & HTTP server ─────────────────────────────────────────────────────────
const app = (0, express_1.default)();
exports.app = app;
app.set('trust proxy', 1); // behind Nginx reverse proxy (fixes express-rate-limit X-Forwarded-For)
const httpServer = (0, http_1.createServer)(app);
// ── Socket.IO ────────────────────────────────────────────────────────────────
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
// ── Security / body / static ──────────────────────────────────────────────────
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
// Webhook endpoints require raw JSON Buffer BEFORE express.json() for HMAC signature verification
app.use('/api/v1/wallet/webhook/stripe', express_1.default.raw({ type: 'application/json' }));
app.use('/api/v1/marketplace/payments/webhook', express_1.default.raw({ type: 'application/json' }));
app.use('/api/v1/streaming/webhook/mux', express_1.default.raw({ type: 'application/json' }));
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads')));
// ── Rate limiting ─────────────────────────────────────────────────────────────
// Global: 100 req / 15 min per IP
app.use('/api/', (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests from this IP, please try again later.' }
}));
// Auth-specific limiter is applied below after V1 is declared (avoids TDZ error)
const authRateLimit = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many auth attempts. Please try again in 15 minutes.' },
    skipSuccessfulRequests: true, // only count failed attempts
});
// ── Top-level health (no auth) ────────────────────────────────────────────────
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
// ── API Routes ────────────────────────────────────────────────────────────────
const V1 = '/api/v1';
// Auth-specific rate limits (applied here so V1 is already declared)
app.use(`${V1}/auth/login`, authRateLimit);
app.use(`${V1}/auth/register`, authRateLimit);
app.use(`${V1}/auth/forgot-password`, authRateLimit);
// Public (no auth)
app.use(`${V1}/auth`, auth_1.default);
app.use(`${V1}/health`, health_1.default);
app.use(`${V1}/notifications/proxy`, notifications_proxy_1.default);
// Webhook routes — Stripe/Mux verify raw body, skip auth middleware
app.use(`${V1}/streaming`, streaming_1.default);
app.use(`${V1}/wallet`, wallet_1.default);
// Public Stripe marketplace webhook route (no authMiddleware — Stripe signs with stripe-signature)
app.post(`${V1}/marketplace/payments/webhook`, (req, res, next) => {
    req.url = '/webhook';
    return marketplace_payments_1.default(req, res, next);
});
// Auth-gated: core
app.use(`${V1}/users`, authMiddleware, users_1.default);
app.use(`${V1}/posts`, authMiddleware, posts_1.default);
app.use(`${V1}/messages`, authMiddleware, messages_1.default);
app.use(`${V1}/upload`, authMiddleware, upload_1.default);
app.use(`${V1}/dating`, authMiddleware, dating_1.default);
// Auth-gated: critical (previously 404ing)
app.use(`${V1}/notifications`, authMiddleware, notifications_1.default);
app.use(`${V1}/friends`, authMiddleware, friends_1.default);
app.use(`${V1}/groups`, authMiddleware, groups_1.default);
app.use(`${V1}/events`, authMiddleware, events_1.default);
app.use(`${V1}/stories`, authMiddleware, stories_1.default);
app.use(`${V1}/search`, authMiddleware, search_1.default);
// Public shipping rate quotes + authenticated seller label generation
app.post(`${V1}/marketplace/shipping/rates`, (req, res, next) => {
    req.url = '/rates';
    return marketplace_shipping_1.default(req, res, next);
});
app.use(`${V1}/marketplace/shipping`, authMiddleware, marketplace_shipping_1.default);
app.use(`${V1}/marketplace/payments`, authMiddleware, marketplace_payments_1.default);
app.use(`${V1}/kyc`, authMiddleware, kyc_1.default);
app.use(`${V1}/billing`, authMiddleware, billing_1.default);
// Auth-gated: high priority
app.use(`${V1}/admin`, authMiddleware, admin_1.default);
app.use(`${V1}/calls`, authMiddleware, calls_1.default);
app.use(`${V1}/settings`, authMiddleware, settings_1.default);
app.use(`${V1}/media`, authMiddleware, media_1.default);
app.use(`${V1}/music`, authMiddleware, music_1.default);
app.use(`${V1}/creator`, authMiddleware, creator_1.default);
app.use(`${V1}/monetization`, authMiddleware, monetization_1.default);
app.use(`${V1}/premium`, authMiddleware, premium_1.default);
app.use(`${V1}/help`, authMiddleware, help_1.default);
// Auth-gated: medium / lower priority
app.use(`${V1}/business`, authMiddleware, business_1.default);
app.use(`${V1}/gaming`, authMiddleware, gaming_1.default);
app.use(`${V1}/gamification`, authMiddleware, gamification_1.default);
app.use(`${V1}/arvr`, authMiddleware, arvr_1.default);
app.use(`${V1}/chatbot`, authMiddleware, chatbot_1.default);
app.use(`${V1}/consent`, authMiddleware, consent_1.consentRoutes);
app.use(`${V1}/content-control`, authMiddleware, content_control_1.default);
app.use(`${V1}/video-music`, authMiddleware, video_music_1.default);
app.use(`${V1}/enterprise`, authMiddleware, enterprise_1.default);
// Sep 2026 — newly wired routes
app.use(`${V1}/auth`, auth_extensions_1.default); // refresh-token, google/apple sync, delete-account
app.use(`${V1}/marketplace`, authMiddleware, marketplace_1.default); // listings CRUD + reviews
// 404
app.use((req, res) => {
    res.status(404).json({ error: 'Not Found', message: `${req.method} ${req.url} not found` });
});
// Error handler
app.use(errorHandler_1.errorHandler);
// ── Server startup ────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
async function startServer() {
    try {
        // FIX: Socket.IO handlers are now active (was commented out before)
        // initializeSocket expects the raw HTTP server, not the Socket.IO instance
        (0, sockets_1.initializeSocket)(httpServer);
        console.log('✓ Socket.IO initialized — real-time is LIVE');
        // ── BullMQ Workers — Gap Fix #4 (Sep 14, 2026) ──────────────────────
        // Start email and push workers so queued jobs are actually processed.
        // Workers gracefully no-op if Redis is unavailable (dev without Redis).
        (0, email_worker_1.startEmailWorker)();
        (0, push_worker_1.startPushWorker)();
        (0, bullmq_queue_1.scheduleRepeatJobs)(); // weekly payouts + hourly story cleanup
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
