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
// GET /api/v1/premium/status
router.get('/status', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const sub = await database_1.prisma.premiumSubscription.findFirst({ where: { userId, status: 'active' }, orderBy: { expiresAt: 'desc' } });
        res.json({ success: true, data: { isPremium: !!sub, subscription: sub } });
    }
    catch (error) {
        logger_1.default.error('Premium status error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/premium/plans
router.get('/plans', async (_req, res) => {
    res.json({ success: true, data: { plans: [
                { id: 'monthly', name: 'LynkApp Plus Monthly', price: 9.99, interval: 'month', features: ['No ads', 'Creator tools', 'Advanced dating', 'Priority support'] },
                { id: 'yearly', name: 'LynkApp Plus Yearly', price: 79.99, interval: 'year', features: ['No ads', 'Creator tools', 'Advanced dating', 'Priority support', '2 months free'] },
            ] } });
});
exports.default = router;
