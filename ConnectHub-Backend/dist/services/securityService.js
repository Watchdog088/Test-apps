"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.securityService = exports.SecurityService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const logger_1 = __importDefault(require("../config/logger"));
class SecurityService {
    constructor() {
        this.algorithm = 'aes-256-gcm';
        this.encryptionKey = process.env.ENCRYPTION_KEY || this.generateEncryptionKey();
        if (!process.env.ENCRYPTION_KEY) {
            logger_1.default.warn('No ENCRYPTION_KEY found in environment. Generated temporary key for session.');
        }
    }
    static getInstance() {
        if (!SecurityService.instance) {
            SecurityService.instance = new SecurityService();
        }
        return SecurityService.instance;
    }
    generateEncryptionKey() {
        return crypto_1.default.randomBytes(32).toString('hex');
    }
    encryptData(data) {
        try {
            const iv = crypto_1.default.randomBytes(16);
            const cipher = crypto_1.default.createCipher('aes-256-cbc', this.encryptionKey);
            let encrypted = cipher.update(data, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            return {
                encrypted,
                iv: iv.toString('hex')
            };
        }
        catch (error) {
            logger_1.default.error('Encryption error:', error);
            throw new Error('Data encryption failed');
        }
    }
    decryptData(encryptedData) {
        try {
            const decipher = crypto_1.default.createDecipher('aes-256-cbc', this.encryptionKey);
            let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            return decrypted;
        }
        catch (error) {
            logger_1.default.error('Decryption error:', error);
            throw new Error('Data decryption failed');
        }
    }
    async hashData(data, saltRounds = 12) {
        try {
            return await bcryptjs_1.default.hash(data, saltRounds);
        }
        catch (error) {
            logger_1.default.error('Hashing error:', error);
            throw new Error('Data hashing failed');
        }
    }
    async verifyHash(data, hash) {
        try {
            return await bcryptjs_1.default.compare(data, hash);
        }
        catch (error) {
            logger_1.default.error('Hash verification error:', error);
            return false;
        }
    }
    sanitizeInput(input) {
        if (!input || typeof input !== 'string')
            return '';
        return input
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
            .replace(/javascript:/gi, '')
            .replace(/on\w+\s*=/gi, '')
            .replace(/[<>'"]/g, (char) => {
            const escapeMap = {
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#x27;'
            };
            return escapeMap[char] || char;
        })
            .trim()
            .substring(0, 10000);
    }
    generateSecureToken(length = 32) {
        return crypto_1.default.randomBytes(length).toString('hex');
    }
    createRateLimiter(windowMs = 15 * 60 * 1000, maxRequests = 100, message) {
        return (0, express_rate_limit_1.default)({
            windowMs,
            max: maxRequests,
            message: message || 'Too many requests from this IP, please try again later.',
            standardHeaders: true,
            legacyHeaders: false,
            keyGenerator: (req) => {
                return `${req.ip}-${crypto_1.default.createHash('md5').update(req.get('User-Agent') || '').digest('hex')}`;
            },
            skip: (req) => {
                const trustedIPs = process.env.TRUSTED_IPS?.split(',') || [];
                return trustedIPs.includes(req.ip);
            }
        });
    }
    validateFileUpload(file) {
        const errors = [];
        if (file.size > 50 * 1024 * 1024) {
            errors.push('File size exceeds 50MB limit');
        }
        const allowedMimeTypes = [
            'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'
        ];
        if (!allowedMimeTypes.includes(file.mimetype)) {
            errors.push('Invalid file type. Only JPEG, PNG, WebP, and HEIC formats are allowed.');
        }
        const filename = file.originalname.toLowerCase();
        const dangerousPatterns = [
            /\.php$/i, /\.exe$/i, /\.bat$/i, /\.sh$/i, /\.js$/i, /\.html$/i, /\.htm$/i,
            /\.\./g,
            /[<>:"|?*]/g
        ];
        const hasDangerousPattern = dangerousPatterns.some(pattern => pattern.test(filename));
        if (hasDangerousPattern) {
            errors.push('Filename contains invalid or potentially dangerous characters');
        }
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    createSecureSession(userId, additionalData = {}) {
        const sessionData = {
            userId,
            timestamp: Date.now(),
            randomSalt: crypto_1.default.randomBytes(16).toString('hex'),
            ...additionalData
        };
        const sessionString = JSON.stringify(sessionData);
        const { encrypted, iv } = this.encryptData(sessionString);
        return Buffer.from(JSON.stringify({ encrypted, iv })).toString('base64');
    }
    validateSession(sessionToken) {
        try {
            const sessionEncrypted = JSON.parse(Buffer.from(sessionToken, 'base64').toString('utf8'));
            const decryptedSession = this.decryptData(sessionEncrypted);
            const sessionData = JSON.parse(decryptedSession);
            const maxAge = 24 * 60 * 60 * 1000;
            if (Date.now() - sessionData.timestamp > maxAge) {
                return { isValid: false };
            }
            return { isValid: true, data: sessionData };
        }
        catch (error) {
            logger_1.default.error('Session validation error:', error);
            return { isValid: false };
        }
    }
    logSecurityEvent(event, userId, details) {
        logger_1.default.warn('SECURITY EVENT', {
            event,
            userId,
            timestamp: new Date().toISOString(),
            details
        });
    }
    detectSuspiciousActivity(req) {
        const reasons = [];
        const sqlPatterns = /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)|('|('')|--|\/\*|\*\/)/gi;
        const queryString = JSON.stringify(req.query);
        const bodyString = JSON.stringify(req.body);
        if (sqlPatterns.test(queryString) || sqlPatterns.test(bodyString)) {
            reasons.push('Potential SQL injection attempt detected');
        }
        const xssPatterns = /<script|javascript:|onclick=|onerror=|onload=/gi;
        if (xssPatterns.test(queryString) || xssPatterns.test(bodyString)) {
            reasons.push('Potential XSS attempt detected');
        }
        if (JSON.stringify(req.body).length > 100000) {
            reasons.push('Unusually large request body');
        }
        const userAgent = req.get('User-Agent') || '';
        if (userAgent.length === 0 || userAgent.includes('bot') || userAgent.includes('crawler')) {
            reasons.push('Suspicious or missing User-Agent');
        }
        return {
            isSuspicious: reasons.length > 0,
            reasons
        };
    }
}
exports.SecurityService = SecurityService;
exports.securityService = SecurityService.getInstance();
//# sourceMappingURL=securityService.js.map