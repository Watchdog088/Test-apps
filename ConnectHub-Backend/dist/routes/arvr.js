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
// GET /api/v1/arvr/filters — list available AR filters/effects
router.get('/filters', async (_req, res) => {
    res.json({ success: true, data: { filters: [
                { id: 'beauty', name: 'Beauty', category: 'face', thumbnailUrl: '/assets/ar/beauty.jpg' },
                { id: 'neon', name: 'Neon Glow', category: 'effects', thumbnailUrl: '/assets/ar/neon.jpg' },
                { id: 'bg_blur', name: 'Background Blur', category: 'background', thumbnailUrl: '/assets/ar/bg_blur.jpg' },
                { id: 'vr_space', name: 'VR Space', category: 'vr', thumbnailUrl: '/assets/ar/vr_space.jpg' },
            ] } });
});
// POST /api/v1/arvr/sessions — record AR/VR session usage
router.post('/sessions', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const { filterId, durationSeconds, mode } = req.body;
        const session = await database_1.prisma.arVrSession.create({ data: { userId, filterId: filterId || 'none', durationSeconds: durationSeconds || 0, mode: mode || 'ar' } });
        res.status(201).json({ success: true, data: { session } });
    }
    catch (error) {
        logger_1.default.error('AR/VR session error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
