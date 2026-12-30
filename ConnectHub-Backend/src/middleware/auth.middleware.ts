/**
 * Authentication Middleware
 * Supports both backend JWTs (HS256) and Firebase Auth ID tokens (RS256).
 * Always sets both req.user.id and req.user.uid for cross-route compatibility.
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getApps, initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';
import path from 'path';
import fs from 'fs';

export interface AuthRequest extends Omit<Request, 'user'> {
    user?: {
        id: string;
        uid: string;
        email: string;
        role: string;
        username?: string;
        isVerified?: boolean;
    };
}

function getFirebaseAuth(): Auth | null {
    try {
        if (!getApps().length) {
            const saPath =
                process.env.FIREBASE_SERVICE_ACCOUNT ||
                process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
                path.join(__dirname, '../../serviceAccountKey.json');
            if (fs.existsSync(saPath)) {
                initializeApp({ credential: cert(require(saPath)) });
            } else {
                initializeApp({ credential: applicationDefault() });
            }
        }
        return getAuth();
    } catch (err: any) {
        console.warn('[authMiddleware] Firebase Admin init failed:', err?.message);
        return null;
    }
}

export const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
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
            const decoded = jwt.verify(token, secret) as any;
            const uid = decoded.uid || decoded.id || decoded.userId;
            (req as AuthRequest).user = {
                id: uid,
                uid,
                email: decoded.email || '',
                role: decoded.role || 'user',
            };
            return next();
        } catch {
            // Fall through to Firebase ID token verification
        }

        // 2. Verify Firebase Auth ID token (used by ConnectHub-SPA / mobile apps)
        const fbAuth = getFirebaseAuth();
        if (fbAuth) {
            const decodedFb = await fbAuth.verifyIdToken(token);
            (req as AuthRequest).user = {
                id: decodedFb.uid,
                uid: decodedFb.uid,
                email: decodedFb.email || '',
                role: (decodedFb as any).role || ((decodedFb as any).admin ? 'admin' : 'user'),
                isVerified: Boolean(decodedFb.email_verified),
            };
            return next();
        }

        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Invalid or expired token'
        });
    } catch (error) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Invalid or expired token'
        });
    }
};
