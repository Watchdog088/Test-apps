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
// GET /api/v1/business/profile
router.get('/profile', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        let profile = await database_1.prisma.businessProfile.findUnique({ where: { userId } });
        if (!profile)
            profile = await database_1.prisma.businessProfile.create({ data: { userId } });
        res.json({ success: true, data: { profile } });
    }
    catch (error) {
        logger_1.default.error('Get business profile error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// PUT /api/v1/business/profile
router.put('/profile', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const { businessName, description, category, website, phone, address } = req.body;
        const profile = await database_1.prisma.businessProfile.upsert({
            where: { userId },
            update: { businessName, description, category, website, phone, address, updatedAt: new Date() },
            create: { userId, businessName, description, category, website, phone, address },
        });
        res.json({ success: true, data: { profile } });
    }
    catch (error) {
        logger_1.default.error('Update business profile error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/business/analytics
router.get('/analytics', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const profileViews = await database_1.prisma.profileView.count({ where: { profileUserId: userId } });
        const followers = await database_1.prisma.follow.count({ where: { followingId: userId } });
        res.json({ success: true, data: { profileViews, followers } });
    }
    catch (error) {
        logger_1.default.error('Business analytics error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
