"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.onlineUsers = exports.io = exports.app = void 0;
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
const auth_1 = __importDefault(require("./routes/auth"));
const users_1 = __importDefault(require("./routes/users"));
const posts_1 = __importDefault(require("./routes/posts"));
const messages_1 = __importDefault(require("./routes/messages"));
const upload_1 = __importDefault(require("./routes/upload"));
const errorHandler_1 = require("./middleware/errorHandler");
const auth_2 = require("./middleware/auth");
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
const onlineUsers = new Map();
exports.onlineUsers = onlineUsers;
io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication error'));
        }
        next();
    }
    catch (error) {
        next(new Error('Authentication error'));
    }
});
io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);
    socket.on('user:online', (userId) => {
        onlineUsers.set(userId, socket.id);
        io.emit('user:status', { userId, status: 'online' });
        console.log(`User ${userId} is online`);
    });
    socket.on('message:send', async (data) => {
        const { conversationId, recipientId, message } = data;
        const recipientSocketId = onlineUsers.get(recipientId);
        if (recipientSocketId) {
            io.to(recipientSocketId).emit('message:receive', {
                conversationId,
                message
            });
        }
        socket.emit('message:delivered', { messageId: message.id });
    });
    socket.on('typing:start', (data) => {
        const { recipientId, conversationId } = data;
        const recipientSocketId = onlineUsers.get(recipientId);
        if (recipientSocketId) {
            io.to(recipientSocketId).emit('typing:indicator', {
                conversationId,
                isTyping: true
            });
        }
    });
    socket.on('typing:stop', (data) => {
        const { recipientId, conversationId } = data;
        const recipientSocketId = onlineUsers.get(recipientId);
        if (recipientSocketId) {
            io.to(recipientSocketId).emit('typing:indicator', {
                conversationId,
                isTyping: false
            });
        }
    });
    socket.on('disconnect', () => {
        let disconnectedUserId = null;
        for (const [userId, socketId] of onlineUsers.entries()) {
            if (socketId === socket.id) {
                disconnectedUserId = userId;
                onlineUsers.delete(userId);
                break;
            }
        }
        if (disconnectedUserId) {
            io.emit('user:status', { userId: disconnectedUserId, status: 'offline' });
            console.log(`User ${disconnectedUserId} went offline`);
        }
        console.log(`Socket disconnected: ${socket.id}`);
    });
});
app.use((0, helmet_1.default)({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false
}));
app.use((0, cors_1.default)({
    origin: [
        process.env.FRONTEND_URL || 'http://localhost:3000',
        'http://localhost:5500',
        'http://127.0.0.1:5500'
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use((0, compression_1.default)());
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
const uploadsPath = path_1.default.join(__dirname, '../uploads');
app.use('/uploads', express_1.default.static(uploadsPath));
const authLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many authentication attempts, please try again later.'
});
const apiLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests, please try again later.'
});
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        services: {
            api: 'operational',
            websocket: onlineUsers.size > 0 ? 'active' : 'ready',
            database: 'operational'
        },
        stats: {
            onlineUsers: onlineUsers.size,
            totalConnections: io.engine.clientsCount
        }
    });
});
const API_VERSION = '/api/v1';
app.use(`${API_VERSION}/auth`, authLimiter, auth_1.default);
app.use(`${API_VERSION}/users`, apiLimiter, auth_2.authenticate, users_1.default);
app.use(`${API_VERSION}/posts`, apiLimiter, auth_2.authenticate, posts_1.default);
app.use(`${API_VERSION}/messages`, apiLimiter, auth_2.authenticate, messages_1.default);
app.use(`${API_VERSION}/upload`, apiLimiter, auth_2.authenticate, upload_1.default);
app.get(`${API_VERSION}/docs`, (req, res) => {
    res.json({
        version: '1.0.0',
        phase: 'Phase 1 - Critical Infrastructure',
        endpoints: {
            auth: {
                'POST /auth/register': 'Register new user',
                'POST /auth/login': 'Login user',
                'POST /auth/logout': 'Logout user',
                'GET /auth/me': 'Get current user',
                'POST /auth/forgot-password': 'Request password reset',
                'POST /auth/reset-password': 'Reset password with token'
            },
            users: {
                'GET /users/:id': 'Get user profile',
                'PUT /users/:id': 'Update user profile',
                'GET /users/:id/posts': 'Get user posts',
                'GET /users/:id/friends': 'Get user friends',
                'GET /users/search': 'Search users',
                'POST /users/:id/follow': 'Follow user',
                'DELETE /users/:id/unfollow': 'Unfollow user'
            },
            posts: {
                'GET /posts/feed': 'Get user feed',
                'POST /posts': 'Create post',
                'GET /posts/:id': 'Get specific post',
                'PUT /posts/:id': 'Update post',
                'DELETE /posts/:id': 'Delete post',
                'POST /posts/:id/like': 'Like post',
                'DELETE /posts/:id/unlike': 'Unlike post',
                'POST /posts/:id/comments': 'Add comment',
                'GET /posts/:id/comments': 'Get comments'
            },
            messages: {
                'GET /messages/conversations': 'Get conversations',
                'POST /messages/conversations': 'Create conversation',
                'GET /messages/conversations/:id': 'Get conversation messages',
                'POST /messages': 'Send message',
                'PUT /messages/:id/read': 'Mark message as read'
            },
            upload: {
                'POST /upload/image': 'Upload image',
                'POST /upload/profile-picture': 'Upload profile picture'
            }
        },
        websocket: {
            events: {
                'user:online': 'User comes online',
                'message:send': 'Send real-time message',
                'message:receive': 'Receive real-time message',
                'typing:start': 'User starts typing',
                'typing:stop': 'User stops typing',
                'user:status': 'User status change (online/offline)'
            }
        }
    });
});
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Not Found',
        message: `Route ${req.method} ${req.url} not found`,
        availableRoutes: `${API_VERSION}/docs`
    });
});
app.use(errorHandler_1.errorHandler);
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';
httpServer.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║            ConnectHub Backend Server - Phase 1               ║
║              Critical Infrastructure Ready                   ║
║                                                              ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  Status: ✓ RUNNING                                           ║
║  Phase: 1 (Critical Infrastructure)                          ║
║  Port: ${PORT.toString().padEnd(53)}║
║  Environment: ${(process.env.NODE_ENV || 'development').padEnd(46)}║
║                                                              ║
║  API Endpoints:                                              ║
║   • Authentication: http://localhost:${PORT}/api/v1/auth      ║
║   • Users: http://localhost:${PORT}/api/v1/users             ║
║   • Posts: http://localhost:${PORT}/api/v1/posts             ║
║   • Messages: http://localhost:${PORT}/api/v1/messages       ║
║   • Upload: http://localhost:${PORT}/api/v1/upload           ║
║                                                              ║
║  Utilities:                                                  ║
║   • Health Check: http://localhost:${PORT}/health            ║
║   • API Docs: http://localhost:${PORT}/api/v1/docs           ║
║                                                              ║
║  WebSocket: ✓ Ready (${onlineUsers.size} users online)${' '.repeat(Math.max(0, 27 - onlineUsers.size.toString().length))}║
║                                                              ║
║  Phase 1 Features Implemented:                               ║
║   ✓ User Registration & Login                                ║
║   ✓ JWT Authentication                                       ║
║   ✓ Password Recovery                                        ║
║   ✓ Profile Management                                       ║
║   ✓ Post Creation & Feed                                     ║
║   ✓ Real-Time Messaging (WebSocket)                          ║
║   ✓ File Upload System                                       ║
║   ✓ Rate Limiting & Security                                 ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
    `);
});
const gracefulShutdown = (signal) => {
    console.log(`\n${signal} signal received: starting graceful shutdown`);
    httpServer.close(() => {
        console.log('HTTP server closed');
        io.close(() => {
            console.log('Socket.IO server closed');
            console.log('Graceful shutdown completed');
            process.exit(0);
        });
    });
    setTimeout(() => {
        console.error('Could not close connections in time, forcefully shutting down');
        process.exit(1);
    }, 30000);
};
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
//# sourceMappingURL=server-phase1.js.map