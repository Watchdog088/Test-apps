"use strict";
/**
 * Authentication Middleware
 * Supports both backend JWTs (HS256) and Firebase Auth ID tokens (RS256).
 * Always sets both req.user.id and req.user.uid for cross-route compatibility.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authMiddleware = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const app_1 = require("firebase-admin/app");
const auth_1 = require("firebase-admin/auth");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
function getFirebaseAuth() {
    try {
        if (!(0, app_1.getApps)().length) {
            const saPath = process.env.FIREBASE_SERVICE_ACCOUNT ||
                process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
                path_1.default.join(__dirname, '../../serviceAccountKey.json');
            if (fs_1.default.existsSync(saPath)) {
                (0, app_1.initializeApp)({ credential: (0, app_1.cert)(require(saPath)) });
            }
            else {
                (0, app_1.initializeApp)({ credential: (0, app_1.applicationDefault)() });
            }
        }
        return (0, auth_1.getAuth)();
    }
    catch (err) {
        console.warn('[authMiddleware] Firebase Admin init failed:', err?.message);
        return null;
    }
}
const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'No token provided'
            });
        }
        const token = authHeader.substring(7);
        const secret = process.env.JWT_SECRET || 'your-secret-key';
        // 1. Try backend-issued JWT first
        try {
            const decoded = jsonwebtoken_1.default.verify(token, secret);
            const uid = decoded.uid || decoded.id || decoded.userId;
            req.user = {
                id: uid,
                uid,
                email: decoded.email || '',
                role: decoded.role || 'user',
            };
            return next();
        }
        catch {
            // Fall through to Firebase ID token verification
        }
        // 2. Verify Firebase Auth ID token (used by ConnectHub-SPA / mobile apps)
        const fbAuth = getFirebaseAuth();
        if (fbAuth) {
            const decodedFb = await fbAuth.verifyIdToken(token);
            req.user = {
                id: decodedFb.uid,
                uid: decodedFb.uid,
                email: decodedFb.email || '',
                role: decodedFb.role || (decodedFb.admin ? 'admin' : 'user'),
                isVerified: Boolean(decodedFb.email_verified),
            };
            return next();
        }
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Invalid or expired token'
        });
    }
    catch (error) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Invalid or expired token'
        });
    }
};
exports.authMiddleware = authMiddleware;
