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
// GET /api/v1/monetization/earnings
router.get('/earnings', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const earnings = await database_1.prisma.creatorEarning.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 });
        const total = earnings.reduce((sum, e) => sum + e.amount, 0);
        res.json({ success: true, data: { earnings, total } });
    }
    catch (error) {
        logger_1.default.error('Get earnings error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/monetization/subscriptions — fans subscribed to this creator
router.get('/subscriptions', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const subs = await database_1.prisma.creatorSubscription.findMany({ where: { creatorId: userId }, include: { subscriber: { select: { id: true, username: true, avatar: true } } }, orderBy: { createdAt: 'desc' } });
        res.json({ success: true, data: { subscriptions: subs, count: subs.length } });
    }
    catch (error) {
        logger_1.default.error('Get subs error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// POST /api/v1/monetization/tips — send a tip to a creator
router.post('/tips', auth_1.authenticate, async (req, res) => {
    try {
        const senderId = req.user.id;
        const { creatorId, amount, message } = req.body;
        if (!creatorId || !amount)
            return res.status(400).json({ success: false, message: 'creatorId and amount required' });
        const tip = await database_1.prisma.tip.create({ data: { senderId, receiverId: creatorId, amount, message } });
        await database_1.prisma.creatorEarning.create({ data: { userId: creatorId, amount, source: 'tip', referenceId: tip.id } });
        res.status(201).json({ success: true, data: { tip } });
    }
    catch (error) {
        logger_1.default.error('Send tip error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
