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
// GET /api/v1/media — list media items for current user
router.get('/', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const type = req.query.type || undefined; // image|video|audio
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 100);
        const skip = (page - 1) * limit;
        const where = { userId };
        if (type)
            where.type = type;
        const [items, total] = await Promise.all([
            database_1.prisma.mediaItem.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
            database_1.prisma.mediaItem.count({ where }),
        ]);
        res.json({ success: true, data: { items, total, page, totalPages: Math.ceil(total / limit) } });
    }
    catch (error) {
        logger_1.default.error('Get media error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// DELETE /api/v1/media/:id
router.delete('/:id', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        await database_1.prisma.mediaItem.deleteMany({ where: { id: req.params.id, userId } });
        res.json({ success: true, message: 'Deleted' });
    }
    catch (error) {
        logger_1.default.error('Delete media error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
