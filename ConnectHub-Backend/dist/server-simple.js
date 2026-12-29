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
const app = (0, express_1.default)();
exports.app = app;
const httpServer = (0, http_1.createServer)(app);
const io = new socket_io_1.Server(httpServer, {
    cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        credentials: true
    },
    transports: ['websocket', 'polling']
});
exports.io = io;
app.use((0, helmet_1.default)({
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use((0, cors_1.default)({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true
}));
app.use((0, compression_1.default)());
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads')));
const limiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        database: {
            url: process.env.DATABASE_URL ? 'Connected' : 'Not configured',
            endpoint: process.env.DATABASE_URL?.split('@')[1]?.split(':')[0] || 'N/A'
        },
        services: {
            api: 'operational',
            websocket: io.engine.clientsCount + ' clients connected',
            storage: process.env.AWS_S3_BUCKET || 'Not configured'
        }
    });
});
app.get('/', (req, res) => {
    res.json({
        message: 'LynkApp API Server',
        version: '1.0.0',
        status: 'Running',
        endpoints: {
            health: '/health',
            api: '/api/v1'
        }
    });
});
const API_VERSION = '/api/v1';
app.get(`${API_VERSION}/test`, (req, res) => {
    res.json({
        message: 'API is working!',
        timestamp: new Date().toISOString()
    });
});
app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.method} ${req.url} not found`,
        availableEndpoints: {
            health: 'GET /health',
            root: 'GET /',
            test: `GET ${API_VERSION}/test`
        }
    });
});
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({
        error: err.message || 'Internal Server Error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════════════════╗
║            LynkApp Backend Server                      ║
╠════════════════════════════════════════════════════════╣
║  Status: ✓ Running                                     ║
║  Port: ${PORT}                                              ║
║  Environment: ${process.env.NODE_ENV || 'development'}                          ║
║  API: http://localhost:${PORT}/api/v1                   ║
║  Health: http://localhost:${PORT}/health                ║
║  WebSocket: Ready for connections                      ║
╠════════════════════════════════════════════════════════╣
║  Database: ${process.env.DATABASE_URL ? '✓ Configured' : '✗ Not configured'}                              ║
║  S3 Bucket: ${process.env.AWS_S3_BUCKET || 'Not configured'}                            ║
╚════════════════════════════════════════════════════════╝
    `);
    if (process.env.DATABASE_URL) {
        const dbEndpoint = process.env.DATABASE_URL.split('@')[1]?.split(':')[0];
        console.log(`📊 Database: ${dbEndpoint}`);
    }
});
process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    httpServer.close(() => {
        console.log('HTTP server closed');
        process.exit(0);
    });
});
process.on('SIGINT', () => {
    console.log('\nSIGINT signal received: closing HTTP server');
    httpServer.close(() => {
        console.log('HTTP server closed');
        process.exit(0);
    });
});
//# sourceMappingURL=server-simple.js.map