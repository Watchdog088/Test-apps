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
// GET /api/v1/creator/profile
router.get('/profile', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        let profile = await database_1.prisma.creatorProfile.findUnique({ where: { userId } });
        if (!profile)
            profile = await database_1.prisma.creatorProfile.create({ data: { userId } });
        res.json({ success: true, data: { profile } });
    }
    catch (error) {
        logger_1.default.error('Get creator profile error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// PUT /api/v1/creator/profile
router.put('/profile', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const { bio, categories, socialLinks, portfolioUrl, rates } = req.body;
        const profile = await database_1.prisma.creatorProfile.upsert({
            where: { userId },
            update: { bio, categories, socialLinks, portfolioUrl, rates, updatedAt: new Date() },
            create: { userId, bio, categories, socialLinks, portfolioUrl, rates },
        });
        res.json({ success: true, data: { profile } });
    }
    catch (error) {
        logger_1.default.error('Update creator profile error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/creator/analytics
router.get('/analytics', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const [posts, followers, totalLikes] = await Promise.all([
            database_1.prisma.post.count({ where: { authorId: userId } }),
            database_1.prisma.follow.count({ where: { followingId: userId } }),
            database_1.prisma.like.count({ where: { post: { authorId: userId } } }),
        ]);
        res.json({ success: true, data: { posts, followers, totalLikes } });
    }
    catch (error) {
        logger_1.default.error('Creator analytics error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
