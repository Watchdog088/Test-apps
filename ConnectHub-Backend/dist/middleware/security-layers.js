"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.protectedStack = exports.securityStack = exports.SQLInjectionPrevention = exports.corsOptions = exports.AdvancedRateLimit = exports.ThreatDetection = exports.SecurityMonitor = exports.AuditLogger = exports.PrivacyGuard = exports.OwnershipGuard = exports.EncryptionService = exports.RBAC = exports.TwoFactorAuth = exports.JWTAuth = exports.InputSanitizer = exports.securityHeaders = exports.IPFilter = exports.DDoSProtection = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = __importDefault(require("crypto"));
const helmet_1 = __importDefault(require("helmet"));
const redis_enhanced_1 = __importDefault(require("../config/redis-enhanced"));
class DDoSProtection {
    static async middleware(req, res, next) {
        const ip = req.ip || req.connection.remoteAddress || 'unknown';
        if (DDoSProtection.suspiciousIPs.has(ip)) {
            res.status(429).json({ error: 'Too many requests from this IP. Access temporarily blocked.' });
            return;
        }
        const result = await redis_enhanced_1.default.checkRateLimit(`ddos:${ip}`, 100, 60);
        if (!result.allowed) {
            DDoSProtection.suspiciousIPs.add(ip);
            setTimeout(() => DDoSProtection.suspiciousIPs.delete(ip), 300000);
            res.status(429).json({
                error: 'Rate limit exceeded',
                retryAfter: 60
            });
            return;
        }
        next();
    }
}
exports.DDoSProtection = DDoSProtection;
DDoSProtection.suspiciousIPs = new Set();
class IPFilter {
    static addToBlacklist(ip) {
        IPFilter.blacklist.add(ip);
    }
    static addToWhitelist(ip) {
        IPFilter.whitelist.add(ip);
    }
    static middleware(req, res, next) {
        const ip = req.ip || req.connection.remoteAddress || 'unknown';
        if (IPFilter.whitelist.size > 0 && !IPFilter.whitelist.has(ip)) {
            res.status(403).json({ error: 'Access forbidden' });
            return;
        }
        if (IPFilter.blacklist.has(ip)) {
            res.status(403).json({ error: 'Access forbidden' });
            return;
        }
        next();
    }
}
exports.IPFilter = IPFilter;
IPFilter.blacklist = new Set();
IPFilter.whitelist = new Set();
exports.securityHeaders = (0, helmet_1.default)({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", 'data:', 'https:'],
            connectSrc: ["'self'"],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        },
    },
    hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
    },
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
});
class InputSanitizer {
    static sanitizeString(input) {
        if (!input)
            return input;
        let sanitized = input;
        for (const pattern of InputSanitizer.sqlInjectionPatterns) {
            sanitized = sanitized.replace(pattern, '');
        }
        for (const pattern of InputSanitizer.xssPatterns) {
            sanitized = sanitized.replace(pattern, '');
        }
        sanitized = sanitized
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#x27;')
            .replace(/\//g, '&#x2F;');
        return sanitized.trim();
    }
    static middleware(req, res, next) {
        if (req.body && typeof req.body === 'object') {
            req.body = InputSanitizer.sanitizeObject(req.body);
        }
        if (req.query && typeof req.query === 'object') {
            req.query = InputSanitizer.sanitizeObject(req.query);
        }
        next();
    }
    static sanitizeObject(obj) {
        if (typeof obj !== 'object' || obj === null) {
            return obj;
        }
        if (Array.isArray(obj)) {
            return obj.map(item => InputSanitizer.sanitizeObject(item));
        }
        const sanitized = {};
        for (const [key, value] of Object.entries(obj)) {
            if (typeof value === 'string') {
                sanitized[key] = InputSanitizer.sanitizeString(value);
            }
            else if (typeof value === 'object') {
                sanitized[key] = InputSanitizer.sanitizeObject(value);
            }
            else {
                sanitized[key] = value;
            }
        }
        return sanitized;
    }
}
exports.InputSanitizer = InputSanitizer;
InputSanitizer.sqlInjectionPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/gi,
    /(--|\||;|'|"|<|>)/g,
    /(\bOR\b|\bAND\b).*?=/gi
];
InputSanitizer.xssPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi
];
class JWTAuth {
    static generateToken(userId, additional) {
        return jsonwebtoken_1.default.sign({ userId, ...additional }, JWTAuth.SECRET, { expiresIn: JWTAuth.EXPIRY });
    }
    static verifyToken(token) {
        try {
            return jsonwebtoken_1.default.verify(token, JWTAuth.SECRET);
        }
        catch (error) {
            throw new Error('Invalid or expired token');
        }
    }
    static async middleware(req, res, next) {
        try {
            const authHeader = req.headers.authorization;
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                res.status(401).json({ error: 'No token provided' });
                return;
            }
            const token = authHeader.substring(7);
            const decoded = JWTAuth.verifyToken(token);
            const session = await redis_enhanced_1.default.getSession(token);
            if (!session) {
                res.status(401).json({ error: 'Session expired' });
                return;
            }
            req.userId = decoded.userId;
            req.token = token;
            next();
        }
        catch (error) {
            res.status(401).json({ error: 'Authentication failed' });
        }
    }
}
exports.JWTAuth = JWTAuth;
JWTAuth.SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
JWTAuth.EXPIRY = '24h';
class TwoFactorAuth {
    static generateSecret() {
        return crypto_1.default.randomBytes(32).toString('hex');
    }
    static generateCode() {
        return Math.floor(100000 + Math.random() * 900000).toString();
    }
    static async verifyCode(secret, code, storedCode) {
        return code === storedCode;
    }
    static async middleware(req, res, next) {
        const userId = req.userId;
        const requires2FA = await redis_enhanced_1.default.get(`2fa:required:${userId}`);
        if (requires2FA) {
            const code = req.headers['x-2fa-code'];
            if (!code) {
                res.status(403).json({ error: '2FA code required', requires2FA: true });
                return;
            }
            const isValid = await redis_enhanced_1.default.get(`2fa:code:${userId}:${code}`);
            if (!isValid) {
                res.status(403).json({ error: 'Invalid 2FA code' });
                return;
            }
            await redis_enhanced_1.default.set(`2fa:verified:${userId}`, true, 3600);
        }
        next();
    }
}
exports.TwoFactorAuth = TwoFactorAuth;
class RBAC {
    static hasPermission(userRole, permission) {
        const rolePermissions = RBAC.roles[userRole] || [];
        return rolePermissions.includes(permission) || rolePermissions.includes('write:all');
    }
    static requirePermission(permission) {
        return async (req, res, next) => {
            const userId = req.userId;
            const userRole = await redis_enhanced_1.default.get(`user:${userId}:role`) || 'user';
            if (!RBAC.hasPermission(userRole, permission)) {
                res.status(403).json({ error: 'Insufficient permissions' });
                return;
            }
            next();
        };
    }
}
exports.RBAC = RBAC;
RBAC.roles = {
    user: ['read:own', 'write:own'],
    premium: ['read:own', 'write:own', 'read:premium'],
    creator: ['read:own', 'write:own', 'read:premium', 'write:content'],
    business: ['read:own', 'write:own', 'read:business', 'write:business'],
    moderator: ['read:all', 'write:moderation'],
    admin: ['read:all', 'write:all', 'delete:all']
};
class EncryptionService {
    static encrypt(text) {
        const iv = crypto_1.default.randomBytes(16);
        const cipher = crypto_1.default.createCipheriv(EncryptionService.ALGORITHM, EncryptionService.KEY, iv);
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        const authTag = cipher.getAuthTag();
        return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
    }
    static decrypt(encryptedText) {
        const parts = encryptedText.split(':');
        const iv = Buffer.from(parts[0], 'hex');
        const authTag = Buffer.from(parts[1], 'hex');
        const encrypted = parts[2];
        const decipher = crypto_1.default.createDecipheriv(EncryptionService.ALGORITHM, EncryptionService.KEY, iv);
        decipher.setAuthTag(authTag);
        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    }
    static async hashPassword(password) {
        const salt = await bcryptjs_1.default.genSalt(12);
        return await bcryptjs_1.default.hash(password, salt);
    }
    static async verifyPassword(password, hash) {
        return await bcryptjs_1.default.compare(password, hash);
    }
    static generateSecureToken(length = 32) {
        return crypto_1.default.randomBytes(length).toString('hex');
    }
}
exports.EncryptionService = EncryptionService;
EncryptionService.ALGORITHM = 'aes-256-gcm';
EncryptionService.KEY = crypto_1.default.scryptSync(process.env.ENCRYPTION_KEY || 'your-encryption-key-change-in-production', 'salt', 32);
class OwnershipGuard {
    static async verifyOwnership(req, res, next, resourceType, resourceId) {
        const userId = req.userId;
        const ownerKey = `owner:${resourceType}:${resourceId}`;
        const ownerId = await redis_enhanced_1.default.get(ownerKey);
        if (ownerId && ownerId !== userId) {
            res.status(403).json({ error: 'Access denied: You do not own this resource' });
            return;
        }
        next();
    }
}
exports.OwnershipGuard = OwnershipGuard;
class PrivacyGuard {
    static async canAccessResource(requestingUserId, resourceOwnerId, resourcePrivacy) {
        if (requestingUserId === resourceOwnerId)
            return true;
        switch (resourcePrivacy) {
            case 'public':
                return true;
            case 'friends':
                const areFriends = await redis_enhanced_1.default.get(`friends:${requestingUserId}:${resourceOwnerId}`);
                return areFriends === true;
            case 'private':
                return false;
            default:
                return false;
        }
    }
}
exports.PrivacyGuard = PrivacyGuard;
class AuditLogger {
    static async log(data) {
        const logEntry = {
            ...data,
            timestamp: new Date().toISOString(),
            severity: data.severity || 'info'
        };
        await redis_enhanced_1.default.publish('audit_logs', logEntry);
        if (data.severity === 'critical' || data.severity === 'error') {
            console.error('[AUDIT - CRITICAL]', logEntry);
        }
    }
    static middleware(action) {
        return async (req, res, next) => {
            const userId = req.userId;
            const ip = req.ip || req.connection.remoteAddress;
            await AuditLogger.log({
                userId,
                action,
                ipAddress: ip,
                userAgent: req.get('user-agent'),
                metadata: {
                    method: req.method,
                    path: req.path,
                    query: req.query
                }
            });
            next();
        };
    }
}
exports.AuditLogger = AuditLogger;
class SecurityMonitor {
    static async detectSuspiciousActivity(req) {
        const userId = req.userId;
        const ip = req.ip || req.connection.remoteAddress;
        const requestStr = JSON.stringify({
            path: req.path,
            query: req.query,
            body: req.body
        });
        for (const pattern of SecurityMonitor.suspiciousPatterns) {
            if (pattern.test(requestStr)) {
                await AuditLogger.log({
                    userId,
                    action: 'suspicious_activity_detected',
                    severity: 'warning',
                    ipAddress: ip,
                    metadata: { pattern: pattern.toString(), request: requestStr }
                });
                return true;
            }
        }
        return false;
    }
    static async middleware(req, res, next) {
        const isSuspicious = await SecurityMonitor.detectSuspiciousActivity(req);
        if (isSuspicious) {
            console.warn('[SECURITY] Suspicious activity detected:', req.path);
        }
        next();
    }
}
exports.SecurityMonitor = SecurityMonitor;
SecurityMonitor.suspiciousPatterns = [
    /admin/i,
    /password/i,
    /token/i,
    /api[_-]?key/i,
    /secret/i
];
class ThreatDetection {
    static async recordFailedLogin(identifier) {
        const key = `failed_login:${identifier}`;
        const count = await redis_enhanced_1.default.incrementCounter(key);
        if (count === 1) {
            const client = redis_enhanced_1.default.getClient();
            await client.expire(key, 3600);
        }
        if (count >= ThreatDetection.MAX_FAILED_LOGINS) {
            await redis_enhanced_1.default.set(`account_locked:${identifier}`, true, ThreatDetection.LOCKOUT_DURATION);
            await AuditLogger.log({
                action: 'account_locked',
                severity: 'critical',
                metadata: { identifier, failedAttempts: count }
            });
        }
        return count;
    }
    static async isAccountLocked(identifier) {
        return await redis_enhanced_1.default.exists(`account_locked:${identifier}`);
    }
    static async clearFailedLogins(identifier) {
        await redis_enhanced_1.default.del(`failed_login:${identifier}`);
    }
}
exports.ThreatDetection = ThreatDetection;
ThreatDetection.MAX_FAILED_LOGINS = 5;
ThreatDetection.LOCKOUT_DURATION = 900;
class AdvancedRateLimit {
    static middleware(req, res, next) {
        const endpoint = req.path;
        const userId = req.userId || req.ip;
        const limit = AdvancedRateLimit.limits[endpoint]
            || AdvancedRateLimit.limits.default;
        redis_enhanced_1.default.checkRateLimit(`ratelimit:${endpoint}:${userId}`, limit.max, limit.window).then(result => {
            res.setHeader('X-RateLimit-Limit', limit.max.toString());
            res.setHeader('X-RateLimit-Remaining', result.remaining.toString());
            if (!result.allowed) {
                res.status(429).json({
                    error: 'Rate limit exceeded',
                    retryAfter: limit.window
                });
                return;
            }
            next();
        }).catch(error => {
            console.error('[RATE LIMIT ERROR]', error);
            next();
        });
    }
}
exports.AdvancedRateLimit = AdvancedRateLimit;
AdvancedRateLimit.limits = {
    '/api/auth/login': { max: 5, window: 60 },
    '/api/auth/register': { max: 3, window: 3600 },
    '/api/posts': { max: 50, window: 60 },
    '/api/messages': { max: 100, window: 60 },
    '/api/upload': { max: 10, window: 60 },
    'default': { max: 100, window: 60 }
};
exports.corsOptions = {
    origin: (origin, callback) => {
        const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
            'http://localhost:3000',
            'http://localhost:5173',
            'https://connecthub.com'
        ];
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        }
        else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    optionsSuccessStatus: 200
};
class SQLInjectionPrevention {
    static middleware(req, res, next) {
        const checkForSQLInjection = (value) => {
            if (typeof value !== 'string')
                return false;
            const sqlPatterns = [
                /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC)\b)/gi,
                /(--|;|\/\*|\*\/|xp_|sp_)/gi,
                /(\bUNION\b|\bJOIN\b)/gi,
            ];
            return sqlPatterns.some(pattern => pattern.test(value));
        };
        for (const value of Object.values(req.query)) {
            if (checkForSQLInjection(value)) {
                res.status(400).json({ error: 'Invalid input detected' });
                return;
            }
        }
        const checkObject = (obj) => {
            if (typeof obj !== 'object')
                return false;
            for (const value of Object.values(obj)) {
                if (typeof value === 'string' && checkForSQLInjection(value)) {
                    return true;
                }
                if (typeof value === 'object' && checkObject(value)) {
                    return true;
                }
            }
            return false;
        };
        if (req.body && checkObject(req.body)) {
            res.status(400).json({ error: 'Invalid input detected' });
            return;
        }
        next();
    }
}
exports.SQLInjectionPrevention = SQLInjectionPrevention;
exports.securityStack = [
    exports.securityHeaders,
    DDoSProtection.middleware,
    IPFilter.middleware,
    SQLInjectionPrevention.middleware,
    InputSanitizer.middleware,
    AdvancedRateLimit.middleware,
    SecurityMonitor.middleware,
];
exports.protectedStack = [
    ...exports.securityStack,
    JWTAuth.middleware,
];
//# sourceMappingURL=security-layers.js.map