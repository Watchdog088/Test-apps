"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const database_1 = require("../config/database");
const auth_1 = require("../middleware/auth");
const logger_1 = __importDefault(require("../config/logger"));
const router = express_1.default.Router();
// Require admin role middleware
const requireAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    next();
};
// GET /api/v1/admin/stats — dashboard overview
router.get('/stats', auth_1.authenticate, requireAdmin, async (req, res) => {
    try {
        const [users, posts, reports, streams] = await Promise.all([
            database_1.prisma.user.count({ where: { isActive: true } }),
            database_1.prisma.post.count(),
            database_1.prisma.report.count({ where: { status: 'pending' } }),
            database_1.prisma.stream.count({ where: { status: 'live' } }),
        ]);
        const newUsersToday = await database_1.prisma.user.count({
            where: { createdAt: { gte: new Date(Date.now() - 86400000) } },
        });
        res.json({ success: true, data: { users, posts, pendingReports: reports, liveStreams: streams, newUsersToday } });
    }
    catch (error) {
        logger_1.default.error('Admin stats error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/admin/users — paginated user list
router.get('/users', auth_1.authenticate, requireAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 100);
        const q = req.query.q || '';
        const skip = (page - 1) * limit;
        const where = {};
        if (q) {
            where.OR = [
                { username: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
            ];
        }
        const [users, total] = await Promise.all([
            database_1.prisma.user.findMany({
                where,
                select: { id: true, username: true, email: true, role: true, isActive: true, isVerified: true, createdAt: true },
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
            }),
            database_1.prisma.user.count({ where }),
        ]);
        res.json({ success: true, data: { users, total, page, totalPages: Math.ceil(total / limit) } });
    }
    catch (error) {
        logger_1.default.error('Admin list users error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// PATCH /api/v1/admin/users/:userId — ban/unban or change role
router.patch('/users/:userId', auth_1.authenticate, requireAdmin, async (req, res) => {
    try {
        const { userId } = req.params;
        const { isActive, role } = req.body;
        const data = {};
        if (typeof isActive === 'boolean')
            data.isActive = isActive;
        if (role && ['user', 'admin', 'moderator'].includes(role))
            data.role = role;
        const updated = await database_1.prisma.user.update({ where: { id: userId }, data, select: { id: true, username: true, isActive: true, role: true } });
        res.json({ success: true, data: { user: updated } });
    }
    catch (error) {
        logger_1.default.error('Admin update user error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/admin/reports — pending content reports
router.get('/reports', auth_1.authenticate, requireAdmin, async (req, res) => {
    try {
        const status = req.query.status || 'pending';
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 100);
        const skip = (page - 1) * limit;
        const [reports, total] = await Promise.all([
            database_1.prisma.report.findMany({
                where: { status },
                include: {
                    reporter: { select: { id: true, username: true, avatar: true } },
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
            }),
            database_1.prisma.report.count({ where: { status } }),
        ]);
        res.json({ success: true, data: { reports, total, page, totalPages: Math.ceil(total / limit) } });
    }
    catch (error) {
        logger_1.default.error('Admin reports error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// PATCH /api/v1/admin/reports/:reportId — resolve a report
router.patch('/reports/:reportId', auth_1.authenticate, requireAdmin, async (req, res) => {
    try {
        const { reportId } = req.params;
        const { status, adminNote } = req.body; // resolved | dismissed
        const report = await database_1.prisma.report.update({
            where: { id: reportId },
            data: { status: status || 'resolved', adminNote, resolvedAt: new Date() },
        });
        res.json({ success: true, data: { report } });
    }
    catch (error) {
        logger_1.default.error('Admin resolve report error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/admin/verifications — pending blue-tick requests
router.get('/verifications', auth_1.authenticate, requireAdmin, async (req, res) => {
    try {
        const requests = await database_1.prisma.verificationRequest.findMany({
            where: { status: 'pending' },
            include: { user: { select: { id: true, username: true, email: true, avatar: true } } },
            orderBy: { createdAt: 'asc' },
        });
        res.json({ success: true, data: { requests } });
    }
    catch (error) {
        logger_1.default.error('Admin verifications error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// PATCH /api/v1/admin/verifications/:id — approve or reject
router.patch('/verifications/:id', auth_1.authenticate, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { action } = req.body; // 'approve' | 'reject'
        const vReq = await database_1.prisma.verificationRequest.update({
            where: { id },
            data: { status: action === 'approve' ? 'approved' : 'rejected', reviewedAt: new Date() },
        });
        if (action === 'approve') {
            await database_1.prisma.user.update({ where: { id: vReq.userId }, data: { isVerified: true } });
        }
        res.json({ success: true, data: { request: vReq } });
    }
    catch (error) {
        logger_1.default.error('Admin verification action error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
