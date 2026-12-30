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
// GET /api/v1/gaming/leaderboard
router.get('/leaderboard', auth_1.authenticate, async (req, res) => {
    try {
        const entries = await database_1.prisma.gamingScore.findMany({ orderBy: { score: 'desc' }, take: 50, include: { user: { select: { id: true, username: true, avatar: true } } } });
        res.json({ success: true, data: { leaderboard: entries } });
    }
    catch (error) {
        logger_1.default.error('Gaming leaderboard error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// POST /api/v1/gaming/scores
router.post('/scores', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const { gameId, score, metadata } = req.body;
        if (!gameId || score === undefined)
            return res.status(400).json({ success: false, message: 'gameId and score required' });
        const entry = await database_1.prisma.gamingScore.create({ data: { userId, gameId, score, metadata } });
        res.status(201).json({ success: true, data: { entry } });
    }
    catch (error) {
        logger_1.default.error('Submit score error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/gaming/achievements
router.get('/achievements', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const achievements = await database_1.prisma.userAchievement.findMany({ where: { userId }, orderBy: { unlockedAt: 'desc' } });
        res.json({ success: true, data: { achievements } });
    }
    catch (error) {
        logger_1.default.error('Get achievements error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
