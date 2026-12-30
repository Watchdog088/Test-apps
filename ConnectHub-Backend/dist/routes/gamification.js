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
// GET /api/v1/gamification/points
router.get('/points', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const record = await database_1.prisma.userPoints.findUnique({ where: { userId } });
        res.json({ success: true, data: { points: record?.points ?? 0, level: record?.level ?? 1 } });
    }
    catch (error) {
        logger_1.default.error('Get points error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// POST /api/v1/gamification/points/award (internal/admin)
router.post('/points/award', auth_1.authenticate, async (req, res) => {
    try {
        const { userId, points, reason } = req.body;
        if (!userId || !points)
            return res.status(400).json({ success: false, message: 'userId and points required' });
        const updated = await database_1.prisma.userPoints.upsert({
            where: { userId },
            update: { points: { increment: points } },
            create: { userId, points, level: 1 },
        });
        await database_1.prisma.pointTransaction.create({ data: { userId, points, reason: reason || 'award', balanceAfter: updated.points } });
        res.json({ success: true, data: { record: updated } });
    }
    catch (error) {
        logger_1.default.error('Award points error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/gamification/badges
router.get('/badges', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const badges = await database_1.prisma.userBadge.findMany({ where: { userId }, orderBy: { awardedAt: 'desc' } });
        res.json({ success: true, data: { badges } });
    }
    catch (error) {
        logger_1.default.error('Get badges error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
