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
// GET /api/v1/calls/history — paginated call history
router.get('/history', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);
        const skip = (page - 1) * limit;
        const [calls, total] = await Promise.all([
            database_1.prisma.videoCall.findMany({
                where: { OR: [{ callerId: userId }, { calleeId: userId }] },
                include: {
                    caller: { select: { id: true, username: true, avatar: true } },
                    callee: { select: { id: true, username: true, avatar: true } },
                },
                orderBy: { startedAt: 'desc' },
                skip,
                take: limit,
            }),
            database_1.prisma.videoCall.count({ where: { OR: [{ callerId: userId }, { calleeId: userId }] } }),
        ]);
        res.json({ success: true, data: { calls, total, page, totalPages: Math.ceil(total / limit) } });
    }
    catch (error) {
        logger_1.default.error('Call history error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// POST /api/v1/calls — initiate a call record
router.post('/', auth_1.authenticate, async (req, res) => {
    try {
        const callerId = req.user.id;
        const { calleeId, type } = req.body; // type: 'video' | 'audio'
        if (!calleeId)
            return res.status(400).json({ success: false, message: 'calleeId required' });
        const call = await database_1.prisma.videoCall.create({
            data: { callerId, calleeId, type: type || 'video', status: 'initiated', startedAt: new Date() },
        });
        res.status(201).json({ success: true, data: { call } });
    }
    catch (error) {
        logger_1.default.error('Create call error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// PATCH /api/v1/calls/:callId — update call status (answered, ended, missed)
router.patch('/:callId', auth_1.authenticate, async (req, res) => {
    try {
        const { callId } = req.params;
        const { status, endedAt, durationSeconds } = req.body;
        const call = await database_1.prisma.videoCall.update({
            where: { id: callId },
            data: { status, endedAt: endedAt ? new Date(endedAt) : undefined, durationSeconds },
        });
        res.json({ success: true, data: { call } });
    }
    catch (error) {
        logger_1.default.error('Update call error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
