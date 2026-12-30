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
// POST /api/v1/content-control/block — block a user
router.post('/block', auth_1.authenticate, async (req, res) => {
    try {
        const blockerId = req.user.id;
        const { blockedId } = req.body;
        if (!blockedId)
            return res.status(400).json({ success: false, message: 'blockedId required' });
        await database_1.prisma.userBlock.upsert({ where: { blockerId_blockedId: { blockerId, blockedId } }, update: {}, create: { blockerId, blockedId } });
        res.json({ success: true, message: 'User blocked' });
    }
    catch (error) {
        logger_1.default.error('Block user error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// DELETE /api/v1/content-control/block/:id — unblock
router.delete('/block/:id', auth_1.authenticate, async (req, res) => {
    try {
        const blockerId = req.user.id;
        await database_1.prisma.userBlock.deleteMany({ where: { blockerId, blockedId: req.params.id } });
        res.json({ success: true, message: 'User unblocked' });
    }
    catch (error) {
        logger_1.default.error('Unblock error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/content-control/blocked — list blocked users
router.get('/blocked', auth_1.authenticate, async (req, res) => {
    try {
        const blockerId = req.user.id;
        const blocks = await database_1.prisma.userBlock.findMany({ where: { blockerId }, include: { blocked: { select: { id: true, username: true, avatar: true } } } });
        res.json({ success: true, data: { blockedUsers: blocks.map(b => b.blocked) } });
    }
    catch (error) {
        logger_1.default.error('Get blocked error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// POST /api/v1/content-control/mute — mute a user (hide from feed without blocking)
router.post('/mute', auth_1.authenticate, async (req, res) => {
    try {
        const muterId = req.user.id;
        const { mutedId } = req.body;
        if (!mutedId)
            return res.status(400).json({ success: false, message: 'mutedId required' });
        await database_1.prisma.userMute.upsert({ where: { muterId_mutedId: { muterId, mutedId } }, update: {}, create: { muterId, mutedId } });
        res.json({ success: true, message: 'User muted' });
    }
    catch (error) {
        logger_1.default.error('Mute user error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
