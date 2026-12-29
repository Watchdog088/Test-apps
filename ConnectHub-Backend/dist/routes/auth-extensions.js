"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const database_1 = require("../config/database");
const auth_middleware_1 = require("../middleware/auth.middleware");
const authMiddleware = auth_middleware_1.authMiddleware;
const router = (0, express_1.Router)();
const JWT_SECRET = process.env.JWT_SECRET || 'changeme';
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET || 'refresh-changeme';
const ACCESS_EXPIRES_IN = '7d';
const REFRESH_EXPIRES_IN = '30d';
router.post('/refresh-token', async (req, res) => {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return res.status(400).json({ error: 'refreshToken required' });
        }
        let payload;
        try {
            payload = jsonwebtoken_1.default.verify(refreshToken, REFRESH_SECRET);
        }
        catch {
            return res.status(401).json({ error: 'Invalid or expired refresh token' });
        }
        const user = await database_1.prisma.user.findUnique({
            where: { id: payload.userId },
            select: { id: true, email: true, role: true, isActive: true },
        });
        if (!user || !user.isActive) {
            return res.status(401).json({ error: 'User not found or deactivated' });
        }
        const newAccess = jsonwebtoken_1.default.sign({ userId: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES_IN });
        const newRefresh = jsonwebtoken_1.default.sign({ userId: user.id }, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES_IN });
        return res.json({ accessToken: newAccess, refreshToken: newRefresh, expiresIn: ACCESS_EXPIRES_IN });
    }
    catch (err) {
        console.error('[auth/refresh-token]', err.message);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
router.post('/verify-email', authMiddleware, async (req, res) => {
    try {
        const uid = req.user?.uid || req.user?.id;
        if (!uid)
            return res.status(401).json({ error: 'Unauthorised' });
        await database_1.prisma.user.updateMany({
            where: { OR: [{ id: uid }, { firebaseUid: uid }] },
            data: { emailVerified: true, updatedAt: new Date() },
        });
        return res.json({ success: true, message: 'Email verified' });
    }
    catch (err) {
        console.error('[auth/verify-email]', err.message);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
router.post('/google', async (req, res) => {
    try {
        const { firebaseUid, email, displayName, photoURL, idToken } = req.body;
        if (!firebaseUid || !email) {
            return res.status(400).json({ error: 'firebaseUid and email are required' });
        }
        const user = await database_1.prisma.user.upsert({
            where: { firebaseUid },
            update: {
                email,
                avatar: photoURL || undefined,
                updatedAt: new Date(),
                emailVerified: true,
            },
            create: {
                firebaseUid,
                email,
                username: email.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase() + '_' + Math.random().toString(36).slice(2, 6),
                firstName: displayName?.split(' ')[0] || '',
                lastName: displayName?.split(' ').slice(1).join(' ') || '',
                avatar: photoURL || null,
                authProvider: 'google',
                emailVerified: true,
                isActive: true,
                role: 'user',
            },
            select: { id: true, email: true, username: true, role: true },
        });
        const accessToken = jsonwebtoken_1.default.sign({ userId: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES_IN });
        const refreshToken = jsonwebtoken_1.default.sign({ userId: user.id }, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES_IN });
        return res.json({ user, accessToken, refreshToken });
    }
    catch (err) {
        console.error('[auth/google]', err.message);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
router.post('/apple', async (req, res) => {
    try {
        const { firebaseUid, email, fullName } = req.body;
        if (!firebaseUid) {
            return res.status(400).json({ error: 'firebaseUid is required' });
        }
        const resolvedEmail = email || `${firebaseUid}@private.apple.com`;
        const user = await database_1.prisma.user.upsert({
            where: { firebaseUid },
            update: { updatedAt: new Date(), emailVerified: true },
            create: {
                firebaseUid,
                email: resolvedEmail,
                username: 'user_' + Math.random().toString(36).slice(2, 10),
                firstName: fullName?.givenName || '',
                lastName: fullName?.familyName || '',
                authProvider: 'apple',
                emailVerified: true,
                isActive: true,
                role: 'user',
            },
            select: { id: true, email: true, username: true, role: true },
        });
        const accessToken = jsonwebtoken_1.default.sign({ userId: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES_IN });
        const refreshToken = jsonwebtoken_1.default.sign({ userId: user.id }, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES_IN });
        return res.json({ user, accessToken, refreshToken });
    }
    catch (err) {
        console.error('[auth/apple]', err.message);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
router.delete('/account', authMiddleware, async (req, res) => {
    try {
        const uid = req.user?.uid || req.user?.id;
        if (!uid)
            return res.status(401).json({ error: 'Unauthorised' });
        const user = await database_1.prisma.user.findFirst({
            where: { OR: [{ id: uid }, { firebaseUid: uid }] },
            select: { id: true, firebaseUid: true, email: true },
        });
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        const prismaId = user.id;
        await database_1.prisma.postEngagement.deleteMany({ where: { userId: prismaId } }).catch(() => { });
        await database_1.prisma.comment.deleteMany({ where: { userId: prismaId } }).catch(() => { });
        await database_1.prisma.post.deleteMany({ where: { userId: prismaId } }).catch(() => { });
        await database_1.prisma.follow.deleteMany({
            where: { OR: [{ followerId: prismaId }, { followingId: prismaId }] },
        }).catch(() => { });
        await database_1.prisma.user.delete({ where: { id: prismaId } });
        try {
            const admin = require('firebase-admin');
            if (admin.apps.length && user.firebaseUid) {
                await admin.auth().deleteUser(user.firebaseUid);
            }
        }
        catch (_) {
        }
        console.log(`[auth/delete-account] Account deleted: ${prismaId} (firebase: ${user.firebaseUid})`);
        return res.json({ success: true, message: 'Account permanently deleted' });
    }
    catch (err) {
        console.error('[auth/delete-account]', err.message);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
exports.default = router;
//# sourceMappingURL=auth-extensions.js.map